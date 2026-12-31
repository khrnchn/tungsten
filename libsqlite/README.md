# libsqlite

An optional driver for `sql.Db` on the C library of SQLite. It is faster than `sql.sqlite`, whose engine is written in Blood. In return it needs the library to be installed and lets C code run in your process.

```blood
provide { libsqlite.Library, libsqlite.Open("library.db") } {
    db.create_tables()?
}
```

- **Settings** are those of `sql.sqlite.Open(path, .{})`: WAL, `synchronous = normal`, foreign keys on, and a wait of 5 seconds for a lock. Change them with `sql.exec_script("pragma synchronous = full")`. The path `":memory:"` keeps the database in memory.
- **Installation:** SQLite 3.37 or newer. macOS has it. On Debian, building needs `libsqlite3-dev` and running needs `libsqlite3-0`.
- **Permission:** the dependency needs `allow_ffi: true`, and so does every `Dep` on the way to it.

```blood
Dep { name: "libsqlite", source: .Path { path: "../libsqlite" }, caps: [.Clock], allow_ffi: true }
```

One connection serves everyone in turn, and a transaction keeps it until it ends. There are no extra connections for reading, no `sql.sqlite.Sqlite` service, and no `begin_with_foreign_keys`.
