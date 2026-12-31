// Writes the database every contender starts from. The same seed gives the same rows.
import { DatabaseSync } from 'node:sqlite'
import { rmSync } from 'node:fs'

const AUTHORS = 1_000
const BOOKS = 20_000

const first = ['Aisha', 'Bjorn', 'Chloé', 'Daniel', 'Elena', 'Farid', 'Grace', 'Hiro', 'Ines', 'Jonas']
const last = ['Rahman', 'Lindqvist', 'Dubois', 'Okafor', 'Petrova', 'Haddad', 'Tan', 'Sato', 'Silva', 'Weber']
const countries = ['Malaysia', 'Sweden', 'France', 'Nigeria', 'Bulgaria', 'Lebanon', 'Singapore', 'Japan', 'Brazil', "Côte d'Ivoire"]
const adjectives = ['Amber', 'Broken', 'Crimson', 'Distant', 'Electric', 'Frozen', 'Gilded', 'Hollow', 'Iron', 'Jade']
const nouns = ['Harbour', 'Lantern', 'Orchard', 'Filament', 'River', 'Mirror', 'Compass', 'Garden', 'Signal', 'Archive']

let state = 2027
function random(below: number): number {
    state = (state * 48271) % 2147483647
    return state % below
}
const pick = (from: string[]) => from[random(from.length)]
const pad = (value: number, width = 2) => String(value).padStart(width, '0')
const date = (year: number, span: number) => `${year + random(span)}-${pad(1 + random(12))}-${pad(1 + random(28))}`
const timestamp = () => `${date(2020, 5)} ${pad(random(24))}:${pad(random(60))}:${pad(random(60))}`

export function seed(path: string) {
    rmSync(path, { force: true })
    const db = new DatabaseSync(path)
    db.exec(`
        PRAGMA page_size = 4096;
        PRAGMA journal_mode = WAL;
        CREATE TABLE authors (
            id integer PRIMARY KEY,
            name text NOT NULL,
            country text NOT NULL,
            created_at text NOT NULL,
            updated_at text NOT NULL
        );
        CREATE TABLE books (
            id integer PRIMARY KEY,
            title text NOT NULL,
            author_id integer NOT NULL REFERENCES authors (id),
            price numeric NOT NULL,
            in_print integer NOT NULL,
            published text NOT NULL,
            created_at text NOT NULL,
            updated_at text NOT NULL
        );
        CREATE INDEX books_author_id_index ON books (author_id);
        BEGIN;
    `)
    const author = db.prepare('INSERT INTO authors VALUES (?, ?, ?, ?, ?)')
    for (let id = 1; id <= AUTHORS; id++) {
        const created = timestamp()
        author.run(id, `${pick(first)} ${pick(last)}`, pick(countries), created, created)
    }
    const book = db.prepare('INSERT INTO books VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    for (let id = 1; id <= BOOKS; id++) {
        const created = timestamp()
        // The id keeps titles unique, so ORDER BY title has one valid answer.
        const title = `The ${pick(adjectives)} ${pick(nouns)} ${pad(id, 5)}`
        const cents = 500 + random(9_500)
        book.run(id, title, 1 + random(AUTHORS), cents / 100, random(5) ? 1 : 0, date(1950, 75), created, created)
    }
    db.exec('COMMIT; PRAGMA wal_checkpoint(TRUNCATE);')
    db.close()
}
