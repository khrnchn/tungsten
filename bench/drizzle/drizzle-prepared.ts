import { and, asc, between, count, eq, gt, sql } from 'drizzle-orm'
import { client, db, drizzleVersion, platform } from './client.ts'
import { main } from './harness.ts'
import { books, now } from './schema.ts'

const placeholder = sql.placeholder
const filter = and(eq(books.inPrint, true), between(books.price, placeholder('low'), placeholder('high')))

const find = db.select().from(books).where(eq(books.id, placeholder('id'))).prepare()
const page = db.select().from(books).where(filter).orderBy(asc(books.title)).limit(25).offset(placeholder('offset')).prepare()
const total = db.select({ count: count() }).from(books).where(filter).prepare()
const eager = db.query.books
    .findMany({ where: gt(books.id, placeholder('after')), orderBy: asc(books.id), limit: 25, with: { author: true } })
    .prepare()
const read = db.select().from(books).where(gt(books.id, placeholder('after'))).orderBy(asc(books.id)).limit(1000).prepare()
// The schema's timestamp functions would run once, in prepare(), so the timestamps are placeholders too.
const update = db
    .update(books)
    .set({ price: sql`${placeholder('price')}`, updatedAt: sql`${placeholder('now')}` })
    .where(eq(books.id, placeholder('id')))
    .prepare()
const insert = db
    .insert(books)
    .values({
        title: placeholder('title'),
        authorId: placeholder('authorId'),
        price: placeholder('price'),
        inPrint: placeholder('inPrint'),
        published: placeholder('published'),
        createdAt: placeholder('now'),
        updatedAt: placeholder('now'),
    })
    .prepare()

main(
    {
        find: (id) => find.get({ id }),
        page: (low, high, offset) => page.all({ low, high, offset }),
        count: (low, high) => total.get({ low, high }).count,
        eager: (after) => eager.execute({ after }).sync(),
        read: (after) => read.all({ after }),
        update: (id, price) => update.run({ id, price, now: now() }).changes,
        insert: (book) => Number(insert.run({ ...book, now: now() }).lastInsertRowid),
        insert_many: (rows) =>
            db.transaction(() => {
                let id = 0
                for (const book of rows) id = Number(insert.run({ ...book, now: now() }).lastInsertRowid)
                return id
            }),
    },
    `${drizzleVersion}, ${platform}`,
)
client.close()
