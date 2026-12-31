# libsqlite

An optional `sql.Db` driver for the SQLite C library. [Marrow](../marrow/README.md) works with either driver. Tungsten uses Blood's `sql.sqlite` by default.

## Requirements

Use a thread-safe build of SQLite 3.37 or newer. On Debian the build needs `libsqlite3-dev` and the executable needs `libsqlite3-0`. The driver runs C code in your process, so set `allow_ffi: true` on every `Dep` in the chain leading to it. See the [benchmark manifest](../bench/blood/package.blood) for a working dependency declaration.

## Open a connection

Provide `Library` and `Open` together. In a Marrow application, use them in place of `sql.sqlite.Open` around the same schema and queries. This [tested example](sqlite_tests.blood) changes the synchronous setting for an in-memory database.

```blood
provide { libsqlite.Library, libsqlite.Open(":memory:") } {
    sql.exec_script("pragma synchronous = full")?
    assert sql"pragma synchronous".scalar<i64>()? == 2
}
```

Pass a file path to keep the data. File connections use WAL, `synchronous = normal`, foreign key checks and a five-second lock timeout. The driver shares one connection across callers. A transaction holds it until commit or rollback.

Use the Blood driver if you need extra reader connections, the `sql.sqlite.Sqlite` service or `begin_with_foreign_keys`.
