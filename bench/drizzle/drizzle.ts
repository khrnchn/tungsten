import { and, asc, between, count, eq, gt } from 'drizzle-orm'
import { client, db, drizzleVersion, platform } from './client.ts'
import { main } from './harness.ts'
import { books } from './schema.ts'

const size = 20
const filter = (low: number, high: number) => and(eq(books.inPrint, true), between(books.price, low, high))

main(
    {
        find: (id) => db.select().from(books).where(eq(books.id, id)).get(),
        page: (low, high, offset) =>
            db.select().from(books).where(filter(low, high)).orderBy(asc(books.title)).limit(25).offset(offset).all(),
        count: (low, high) => db.select({ count: count() }).from(books).where(filter(low, high)).get().count,
        eager: (after) =>
            db.query.books
                .findMany({ where: gt(books.id, after), orderBy: asc(books.id), limit: 25, with: { author: true } })
                .sync(),
        read: (after) => db.select().from(books).where(gt(books.id, after)).orderBy(asc(books.id)).limit(1000).all(),
        update: (id, price) => db.update(books).set({ price }).where(eq(books.id, id)).run().changes,
        insert: (book) => Number(db.insert(books).values(book).run().lastInsertRowid),
        insert_many: (rows) =>
            db.transaction((tx) => {
                let id = 0
                for (let start = 0; start < rows.length; start += size) {
                    id = Number(tx.insert(books).values(rows.slice(start, start + size)).run().lastInsertRowid)
                }
                return id
            }),
    },
    `${drizzleVersion}, ${platform}`,
)
client.close()
