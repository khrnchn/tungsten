import { relations } from 'drizzle-orm'
import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const now = () => new Date().toISOString().slice(0, 19).replace('T', ' ')

const timestamps = {
    createdAt: text('created_at').notNull().$defaultFn(now),
    updatedAt: text('updated_at').notNull().$defaultFn(now).$onUpdateFn(now),
}

export const authors = sqliteTable('authors', {
    id: integer('id').primaryKey(),
    name: text('name').notNull(),
    country: text('country').notNull(),
    ...timestamps,
})

export const books = sqliteTable(
    'books',
    {
        id: integer('id').primaryKey(),
        title: text('title').notNull(),
        authorId: integer('author_id').notNull().references(() => authors.id),
        // numeric() would send prices as text, which makes the price filter much slower.
        price: real('price').notNull(),
        inPrint: integer('in_print', { mode: 'boolean' }).notNull(),
        published: text('published').notNull(),
        ...timestamps,
    },
    (table) => [index('books_author_id_index').on(table.authorId)],
)

export const booksRelations = relations(books, ({ one }) => ({
    author: one(authors, { fields: [books.authorId], references: [authors.id] }),
}))

export type Author = typeof authors.$inferSelect
export type Book = typeof books.$inferSelect
export type NewBook = Pick<Book, 'title' | 'authorId' | 'price' | 'inPrint' | 'published'>
