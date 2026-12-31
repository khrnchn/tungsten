import type { Author, Book, NewBook } from './schema.ts'

export type BookWithAuthor = Book & { author: Author }

export type Operations = {
    find(id: number): Book
    page(low: number, high: number, offset: number): Book[]
    count(low: number, high: number): number
    eager(after: number): BookWithAuthor[]
    read(after: number): Book[]
    update(id: number, price: number): number
    insert(book: NewBook): number
    insert_many(books: NewBook[]): number
}

/** The parameter sequence every contender shares. */
function createRng() {
    let state = 1
    return () => (state = (state * 48271) % 2147483647)
}

const newBook = (a: number, b: number): NewBook => ({
    title: `New book ${a}`,
    authorId: 1 + (a % 1000),
    price: (500 + (b % 9500)) / 100,
    inPrint: b % 2 === 0,
    published: '2024-01-15',
})

const low = (a: number) => 5 + (a % 40)

const parameters: { [K in keyof Operations]: (a: number, b: number) => Parameters<Operations[K]> } = {
    find: (a) => [1 + (a % 20000)],
    page: (a, b) => [low(a), low(a) + 40, (b % 40) * 25],
    count: (a) => [low(a), low(a) + 40],
    eager: (a) => [a % 19975],
    read: (a) => [a % 19000],
    update: (a, b) => [1 + (a % 20000), (500 + (b % 9500)) / 100],
    insert: (a, b) => [newBook(a, b)],
    insert_many: (a, b) => [Array.from({ length: 1000 }, (_, i) => newBook(a + i, b + i))],
}

export function main(operations: Operations, about: string) {
    const [mode, , ...plan] = process.argv.slice(2)
    if (mode === 'bench') bench(operations, plan, about)
    else transcript(operations)
}

/** Times each "workload:warmup:ops" step and prints one JSON line for it. */
function bench(operations: Operations, plan: string[], about: string) {
    console.log(JSON.stringify({ about }))

    for (const step of plan) {
        const [workload, warmup, ops] = step.split(':')
        const operation = operations[workload] as (...args: unknown[]) => number | Book | Book[]
        const next = createRng()
        const ns: number[] = []
        let sum = 0

        for (let i = -Number(warmup); i < Number(ops); i++) {
            const args = parameters[workload](next(), next())

            const start = process.hrtime.bigint()
            const result = operation(...args)
            if (typeof result === 'number') sum += result
            else if (Array.isArray(result)) sum += result.length + result[result.length - 1].id
            else sum += result.id
            const end = process.hrtime.bigint()

            if (i >= 0) ns.push(Number(end - start))
        }

        console.log(JSON.stringify({ workload, sum, ns }))
    }
}

/** Prints the results of a fixed list of operations, for comparison with the other contenders. */
function transcript(operations: Operations) {
    const lines: string[] = []
    const line = (...cells: (string | number)[]) => lines.push(cells.join('|'))
    const next = createRng()
    let a = 0
    let b = 0

    for (let i = 0; i < 5; i++) {
        a = next()
        b = next()
        line('find', ...bookCells(operations.find(...parameters.find(a, b))))
        for (const book of operations.page(...parameters.page(a, b))) line('page', ...bookCells(book))
        line('count', operations.count(...parameters.count(a, b)))
        for (const book of operations.eager(...parameters.eager(a, b))) {
            const { id, name, country, createdAt, updatedAt } = book.author
            line('eager', ...bookCells(book), id, name, country, createdAt, updatedAt)
        }
        line('update', operations.update(...parameters.update(a, b)))
        line('updated', ...bookCells(operations.find(...parameters.find(a, b))))
        const id = operations.insert(...parameters.insert(a, b))
        line('insert', id)
        line('inserted', ...bookCells(operations.find(id)))
    }
    for (const book of operations.read(...parameters.read(a, b))) line('read', ...bookCells(book))
    const id = operations.insert_many(...parameters.insert_many(a, b))
    line('insert_many', id)
    line('inserted', ...bookCells(operations.find(id)))
    line('count', operations.count(...parameters.count(a, b)))
    console.log(lines.join('\n'))
}

const bookCells = (book: Book) => [
    book.id,
    book.title,
    book.authorId,
    Math.round(book.price * 100),
    Number(book.inPrint),
    book.published,
    stamp(book.createdAt),
    stamp(book.updatedAt),
]

/** Rows written by this run carry the current time, so they all print as "now". */
const stamp = (timestamp: string) => (timestamp.length === 19 && timestamp > '2026' ? 'now' : timestamp)
