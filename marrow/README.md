# Marrow

[Tungsten](../README.md) uses Marrow to store and query records in SQLite. You can use it without the panel. Describe each table with a `Model`, group the models in a `Schema`, and provide a `sql.Db` connection.

## A small library

This [tested example](marrow_tests.blood) uses Blood's in-memory SQLite driver. It saves an author and a book, finds Ana's books priced at 20 or less, then loads the linked author in one query.

```blood
let db = marrow.Schema {
    models: [
        marrow.Model { table: "authors", title: "name", columns: [marrow.column("name")] },
        marrow.Model {
            table: "books", title: "title", history: true,
            columns: [
                marrow.column("title"), marrow.column("isbn").unique(),
                marrow.column("price", .Number), marrow.column("author", .Link("authors")),
            ],
        },
    ],
}
provide { std.sys.Clock.Test, std.sys.Random.Live, sql.sqlite.Memory } {
    db.create_tables()?
    let ana = db.save("authors", 0, 0, marrow.values([("name", "Ana")]))?
    let _ = db.save("books", 0, 0, marrow.values([
        ("title", "Trees"), ("price", "12.5"), ("author", "${ana.id}"),
    ]))?
    let cheap = db.query("books").filter("author", "${ana.id}")
        .between("price", "", "20").sort("title").limit(25).get()?
    let authors = db.query("authors").parents_of(cheap, "author")?
    assert cheap.len() == 1 && authors.get(ana.id)?.values.get("name")? == "Ana"
}
```

For a file, see how [the panel](../filament/main.blood) uses `sql.sqlite.Open`. The optional [libsqlite driver](../libsqlite/README.md) uses the SQLite C library.

## Reading and writing

- **Schema.** `create_tables` adds missing tables, model columns and link indexes. It creates or removes unique indexes to match the model. Use a migration to rename or drop columns or change their types.
- **Reads.** `get` returns records with an ID, a revision and a map of strings. `get_as<T>` reads the fields of an `@derive(sql.Row)` struct by name. Use `parents_of` or `children_of` to load related records for a whole page.
- **Queries.** Bounds are inclusive. An empty bound leaves that side open. Text sorts use SQLite's case-insensitive ASCII order, with missing values last. Queries skip trashed records by default. Guards restrict reads, including linked titles.
- **Edits.** Pass zero for both ID and revision to create a record. To replace it, pass its ID, the revision you read and all field values. `save` rejects stale edits with `Conflict`. `save_all` commits the entire batch or rolls it back. Numbers that cannot round-trip through storage are refused.
- **Bulk updates.** `update` changes only the supplied columns on every match and advances each revision. It skips the stale edit check, so use `save` for a form.
- **Trash and history.** Trashed records release unique values. Restoring one can fail if another record has claimed its value. Enable `history` to keep snapshots for field recovery. List sensitive columns in `withheld` to keep their values out of snapshots. Permanent deletion also erases history.
