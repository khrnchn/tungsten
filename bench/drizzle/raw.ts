import { client, platform } from './client.ts'
import { main } from './harness.ts'
import { now, type NewBook } from './schema.ts'

const book = `
    books.id, books.title, books.author_id AS authorId, books.price, books.in_print AS inPrint, books.published,
    books.created_at AS createdAt, books.updated_at AS updatedAt
`
const find = client.prepare(`SELECT ${book} FROM books WHERE id = ?`)
const page = client.prepare(`SELECT ${book} FROM books WHERE in_print = 1 AND price BETWEEN ? AND ? ORDER BY title LIMIT 25 OFFSET ?`)
const count = client.prepare('SELECT count(*) AS count FROM books WHERE in_print = 1 AND price BETWEEN ? AND ?')
const eager = client.prepare(`
    SELECT ${book}, authors.name, authors.country, authors.created_at AS authorCreatedAt, authors.updated_at AS authorUpdatedAt
    FROM (SELECT * FROM books WHERE id > ? ORDER BY id LIMIT 25) AS books
    JOIN authors ON authors.id = books.author_id ORDER BY books.id
`)
const read = client.prepare(`SELECT ${book} FROM books WHERE id > ? ORDER BY id LIMIT 1000`)
const update = client.prepare('UPDATE books SET price = ?, updated_at = ? WHERE id = ?')
const insert = client.prepare(`
    INSERT INTO books (title, author_id, price, in_print, published, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
`)
const size = 20
const insertMany = client.prepare(`
    INSERT INTO books (title, author_id, price, in_print, published, created_at, updated_at)
    VALUES ${Array(size).fill('(?, ?, ?, ?, ?, ?, ?)').join(', ')}
`)

function create({ title, authorId, price, inPrint, published }: NewBook) {
    const time = now()
    return Number(insert.run(title, authorId, price, Number(inPrint), published, time, time).lastInsertRowid)
}

main(
    {
        find: (id) => find.get(id),
        page: (low, high, offset) => page.all(low, high, offset),
        count: (low, high) => count.get(low, high).count,
        eager: (after) =>
            eager.all(after).map(({ name, country, authorCreatedAt, authorUpdatedAt, ...row }) => ({
                ...row,
                author: { id: row.authorId, name, country, createdAt: authorCreatedAt, updatedAt: authorUpdatedAt },
            })),
        read: (after) => read.all(after),
        update: (id, price) => update.run(price, now(), id).changes,
        insert: create,
        insert_many: client.transaction((books: NewBook[]) => {
            let id = 0
            for (let start = 0; start < books.length; start += size) {
                const time = now()
                const values: (string | number)[] = []
                for (const { title, authorId, price, inPrint, published } of books.slice(start, start + size)) {
                    values.push(title, authorId, price, Number(inPrint), published, time, time)
                }
                id = Number(insertMany.run(...values).lastInsertRowid)
            }
            return id
        }),
    },
    platform,
)
client.close()
