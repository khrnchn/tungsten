// Checks that every contender returns the same data, then times them and prints the result tables.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { parseArgs } from 'node:util'
import { seed } from './seed.ts'

type Contender = { id: string; name: string; command: string[] }
type Round = { workload: string; sum: number; ns: number[] }
type Result = Contender & { about: string; peakKb: number; rounds: Round[][] }

// Writes come last, so every read sees the seeded rows only.
const plan = {
    find: { title: 'Find by id', warmup: 2000, ops: 5000 },
    page: { title: 'Filtered page', warmup: 50, ops: 200 },
    count: { title: 'Count', warmup: 50, ops: 200 },
    eager: { title: 'Eager load', warmup: 500, ops: 1000 },
    read: { title: 'Read 1,000', warmup: 50, ops: 200 },
    update: { title: 'Update', warmup: 1000, ops: 3000 },
    insert: { title: 'Insert', warmup: 1000, ops: 3000 },
    insert_many: { title: 'Insert 1,000', warmup: 5, ops: 20 },
}

const { values: options } = parseArgs({
    options: {
        rounds: { type: 'string', default: '15' },
        only: { type: 'string' },
    },
})
const rounds = Number(options.rounds)
const only = options.only?.split(',')

const contenders: Contender[] = JSON.parse(readFileSync(`${import.meta.dirname}/contenders.json`, 'utf8')).filter(
    ({ id }: Contender) => !only || only.includes(id),
)
if (!contenders.length) throw new Error('--only matched no contender')

seed('seed.sqlite')

/** Runs one contender on a fresh copy of the database, and lets C SQLite verify the file afterwards. */
function run(contender: Contender, mode: string, steps: string[] = []) {
    const path = `${contender.id}.sqlite`
    copyFileSync('seed.sqlite', path)

    const command = ['-f', '%M', '-o', 'peak', ...contender.command, mode, path, ...steps]
    const { status, stdout, stderr } = spawnSync('/usr/bin/time', command, { encoding: 'utf8', maxBuffer: 1 << 28 })
    if (status !== 0) throw new Error(`${contender.name} failed with status ${status}\n${stderr}`)

    const db = new DatabaseSync(path)
    const integrity = Object.values(db.prepare('PRAGMA integrity_check').get()!)[0]
    const orphans = db.prepare('PRAGMA foreign_key_check').all().length
    const { rows } = db.prepare('SELECT count(*) AS rows FROM books').get() as { rows: number }
    db.close()
    for (const suffix of ['', '-wal', '-shm']) rmSync(path + suffix, { force: true })
    if (integrity !== 'ok' || orphans) throw new Error(`${contender.name} left a damaged database: ${integrity}, ${orphans} orphans`)

    return { stdout, rows, peakKb: Number(readFileSync('peak', 'utf8')) }
}

const transcripts = contenders.map((contender) => ({ contender, ...run(contender, 'transcript') }))
const expected = transcripts[0]
for (const { contender, stdout, rows } of transcripts) {
    const digest = createHash('sha256').update(stdout).digest('hex').slice(0, 16)
    console.error(`${digest} ${contender.name}`)
    if (stdout !== expected.stdout || rows !== expected.rows) {
        const mine = stdout.split('\n')
        const theirs = expected.stdout.split('\n')
        const at = theirs.findIndex((line, i) => line !== mine[i])
        console.error(`line ${at + 1}, ${expected.contender.name}: ${theirs[at]}\nline ${at + 1}, ${contender.name}: ${mine[at]}`)
        throw new Error(`${contender.name} and ${expected.contender.name} disagree, so nothing was timed`)
    }
}

const results: Result[] = contenders.map((contender) => ({ ...contender, about: '', peakKb: 0, rounds: [] }))
const steps = Object.entries(plan).map(([workload, { warmup, ops }]) => `${workload}:${warmup}:${ops}`)
const sums = new Map<string, number>()

for (let round = 0; round < rounds; round++) {
    console.error(`round ${round + 1} of ${rounds}`)
    // A new order every round, so no contender always runs after the same neighbour.
    const order = results.map((_, i) => results[(i + round) % results.length])
    if (round % 2) order.reverse()

    for (const result of order) {
        const { stdout, peakKb } = run(result, 'bench', steps)
        const [{ about }, ...timings] = stdout.trim().split('\n').map((line) => JSON.parse(line))
        result.about = about
        result.peakKb = Math.max(result.peakKb, peakKb)
        result.rounds.push(timings)
        const got = timings.map(({ workload, ns }: Round) => `${workload}:${ns.length}`)
        const wanted = Object.entries(plan).map(([workload, { ops }]) => `${workload}:${ops}`)
        if (`${got}` !== `${wanted}`) throw new Error(`${result.name} timed ${got} instead of ${wanted}`)
        for (const { workload, sum } of timings) {
            if (!sums.has(workload)) sums.set(workload, sum)
            if (sums.get(workload) !== sum) throw new Error(`${result.name} returned a different checksum for ${workload}`)
        }
    }
}

const median = (values: number[]) => quantile(values, 0.5)
function quantile(values: number[], q: number) {
    const sorted = values.toSorted((a, b) => a - b)
    return sorted[Math.ceil(sorted.length * q) - 1]
}

const summary = results.map(({ rounds, ...contender }) => ({
    ...contender,
    workloads: Object.fromEntries(
        Object.keys(plan).map((workload, i) => {
            const perRound = rounds.map((round) => round[i].ns)
            const rates = perRound.map((ns) => (1e9 * ns.length) / ns.reduce((a, b) => a + b, 0))
            const all = perRound.flat()
            return [
                workload,
                {
                    opsPerSecond: median(rates),
                    slowestRound: Math.min(...rates),
                    fastestRound: Math.max(...rates),
                    p50Us: quantile(all, 0.5) / 1000,
                    p99Us: quantile(all, 0.99) / 1000,
                },
            ]
        }),
    ),
}))
if (existsSync('/out')) writeFileSync('/out/results.json', JSON.stringify({ rounds, plan, contenders: summary }, null, 2))

const digits = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: value < 10 ? 1 : 0 })
const table = (title: string, header: string[], rows: string[][]) =>
    `### ${title}\n\n|  | ${header.join(' | ')} |\n| --- |${' ---: |'.repeat(header.length)}\n` +
    rows.map((row) => `| ${row.join(' | ')} |\n`).join('')
const titles = Object.values(plan).map(({ title }) => title)

console.log(
    [
        table(
            'Operations per second',
            [...titles, 'Peak MB'],
            summary.map(({ name, workloads, peakKb }) => [
                name,
                ...Object.values(workloads).map(({ opsPerSecond }) => digits(opsPerSecond)),
                digits(peakKb / 1024),
            ]),
        ),
        table(
            'Latency in microseconds, p50 / p99',
            titles,
            summary.map(({ name, workloads }) => [
                name,
                ...Object.values(workloads).map(({ p50Us, p99Us }) => `${digits(p50Us)} / ${digits(p99Us)}`),
            ]),
        ),
        `### Versions\n\n${summary.map(({ name, about }) => `- ${name}: ${about}\n`).join('')}`,
    ].join('\n'),
)
