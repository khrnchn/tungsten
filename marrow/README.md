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

- **Schema.** `create_tables` adds missing tables, model columns and link indexes. It creates or removes unique indexes to match the model. Set `within` on a column to make its values unique within another column, such as an owner. Use a migration to rename or drop columns or change their types.
- **Reads.** `get` returns records with an ID, a revision and a map of strings. `get_as<T>` reads the fields of an `@derive(sql.Row)` struct by name. Use `parents_of` or `children_of` to load related records for a whole page.
- **Queries.** Bounds are inclusive. An empty bound leaves that side open. Text sorts use SQLite's case-insensitive ASCII order, with missing values last. Queries skip trashed records by default. Guards restrict reads, including linked titles.
- **Edits.** Pass zero for both ID and revision to create a record. To replace it, pass its ID, the revision you read and all field values. `save` rejects stale edits with `Conflict`. `save_all` commits the entire batch or rolls it back. Numbers that cannot round-trip through storage are refused.
- **Bulk updates.** `update` changes only the supplied columns on every match and advances each revision. It skips the stale edit check, so use `save` for a form.
- **Trash and history.** Trashed records release unique values. Restoring one can fail if another record has claimed its value. Enable `history` to keep snapshots for field recovery. List sensitive columns in `withheld` to keep their values out of snapshots. Permanent deletion also erases history.

## Many-to-many links

Give the owner model a `many` entry. Here a book can have several writers. The share belongs to the credit, so the same author can have different shares on different books.

```blood
many: [marrow.Many {
    name: "writers", target: "authors", through: "credits",
    columns: [marrow.column("share", .Number)],
}],
```

`create_tables` creates `credits` with foreign keys, a primary key on `(owner_id, target_id)` and a reverse index. Each join table has one owner model. Use a distinct table name for each relationship. Extra columns can hold text, numbers, booleans or lists.

```blood
let books = db.query("books").guard("authors", .Only { column: "team", value: "A" })
let matches = books.clone().filter("writers", "1").get()?
let writers = books.linked("writers")?
let counts = books.link_counts("writers")?
```

The example assumes an author column called `team`. Both `linked` and `link_counts` take one query for the entire owner selection, including any page limit. Look up the owner ID in the result. Missing keys mean no visible links. Each `Linked` holds the target `record` and the pair's `extra` values. Full owner reads also return the visible IDs as a JSON list of strings, or an empty string. Use `any_of` to match any selected ID, `filter("writers", "")` for no visible writers and `containing` for title search.

```blood
let .Some(book) = books.first()? else { return }
let edit = marrow.LinkEdit {
    name: "writers", mode: .Sync,
    pairs: [marrow.Pair { id: 1, extra: marrow.values([("share", "25")]) }],
}
let write = books.protect(marrow.Write {
    table: "books", id: book.id, revision: book.revision, values: book.values.clone(),
    links: [edit], actor: "Editor",
})
let saved = db.save_all([write])?
```

Pass the full owner values and the revision you read. `protect` copies the query's guards onto the write. Check application permissions separately. Only explicit `links` change a join table. Use `.Attach` to add pairs, `.Detach` with IDs only to remove them and `.Edit` to change extra values. `.Sync` replaces the visible set and keeps omitted extra values on retained pairs. Hidden and trashed targets stay linked. Invalid targets, duplicate pairs and stale owners roll back the whole batch.

Link changes advance the owner's revision. History stores the ordered pairs as a JSON array under the link name. Include that name in `withheld` to exclude the whole set. As with scalar snapshots, apply current access rules before showing or restoring history. Trashing either endpoint preserves the pairs. Permanent deletion removes its join rows.

### In a panel

On the owner resource, add a field such as `field("writers", "Writers", "select").belongs_to_many("authors", "credits", [field("share", "Share", "number")])`. The panel builds the Marrow definition from this field. Use `column("writers", "Writers").tags().multi_filter()` for title badges or `.link_count()` for a count. Search and filtering respect the target's visibility rules.

Editing a membership requires permission to create or edit the owner and to view the affected target. Use optional scalar fields for extra values. The relation table edits them, undo restores them and replication copies them with visible links. CSV and Excel imports match visible titles. They skip count columns by default and leave pair details blank. The assistant can read and filter links. It directs edits to the form.

See [the in-memory tests](links_tests.blood) and [the panel example](../filament/demo.blood).
