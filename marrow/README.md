# Marrow

The ORM behind [Tungsten](../README.md), usable on its own. You describe your tables in Blood, and Marrow creates them, queries them and keeps their history in SQLite.

```blood
let db = marrow.Schema {
    models: [
        marrow.Model { table: "authors", title: "name", columns: [marrow.column("name")] },
        marrow.Model {
            table: "books", title: "title", history: true,
            columns: [
                marrow.column("title"),
                marrow.column("isbn").unique(),
                marrow.column("price", .Number),
                marrow.column("author", .Link("authors")),
            ],
        },
    ],
}

provide { sql.sqlite.Open("library.db", .{}) } {
    db.create_tables()?
    let ana = db.save("authors", 0, 0, marrow.values([("name", "Ana")]))?
    let cheap = db.query("books").filter("author", "${ana.id}").between("price", "", "20").sort("title").limit(25).get()?
    let authors = db.query("authors").parents_of(cheap, "author")?
}
```

| Part | What it does |
| --- | --- |
| Tables | Creates missing tables, columns and indexes. Never drops or renames anything |
| Queries | Filters, ranges, search, sorting, paging, counts, distinct values, raw SQL conditions |
| Relatives | `parents_of` and `children_of` load linked records in one read |
| Typed reads | `get_as<T>` reads into your own `@derive(sql.Row)` struct |
| Writes | Batches are saved together or not at all, and a stale revision is refused |
| Updates | `update` sets a few columns on every match of a query and gives each record a new revision |
| Trash | Deleted records can be restored, and give up their unique values until then |
| History | Every past state of a record, who changed it, and undo for single fields |
| Guards | Limit what a query may read, including the titles of linked records |

Numbers are kept exactly or refused. SQLite is the only database tested so far.

Marrow runs on any `sql.Db`. [`libsqlite`](../libsqlite/README.md) uses the C library of SQLite and is faster than `sql.sqlite`, but it has to be installed.
