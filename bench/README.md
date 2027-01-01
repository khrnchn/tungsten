# ORM benchmark

Compare [Marrow](../marrow/README.md), Laravel Eloquent and Drizzle on eight SQLite workloads. Raw SQL runs on PDO, better-sqlite3, bun:sqlite and Blood's `sql.sqlite` give a baseline for each platform.

Run `bench/run.sh` from the repository root with Docker. It builds the image and runs 15 rounds by default. Use `--rounds 1` for a smoke test or `--only` with a comma-separated list of [contender IDs](contenders.json) to run a subset. Set `BENCH_CPUS` to choose the CPUs (default `2,3`). Use a quiet machine for comparisons.

## Results

Measured on 1 January 2027 on an Apple M5 in Docker, with 15 rounds on two CPU cores. The table shows operations per second, so higher is better. The fastest ORM of each column is bold, and so is any within 1% of it. Raw SQL is there for comparison.

|  | Find by id | Filtered page | Count | Eager load | Read 1,000 | Update | Insert | Insert 1,000 | Peak MB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Eloquent | 66,152 | 815 | **1,937** | 7,279 | 688 | 64,061 | 39,586 | 122 | 55 |
| Drizzle, Node | 32,862 | 849 | 1,890 | 7,280 | 1,401 | 50,720 | 44,117 | 112 | 252 |
| Drizzle prepared, Node | 542,912 | **866** | 1,900 | 17,418 | 1,447 | 242,365 | 166,661 | 508 | 127 |
| Drizzle, Bun | 76,038 | 824 | 1,702 | 13,218 | 3,193 | 96,711 | 75,383 | 216 | 92 |
| Drizzle prepared, Bun | 476,996 | 833 | 1,709 | 29,537 | 3,365 | **319,489** | **219,733** | **880** | 77 |
| Raw SQL, PDO | 855,028 | 936 | 2,081 | 70,126 | 3,761 | 337,990 | 242,036 | 1,052 | 36 |
| Raw SQL, better-sqlite3 | 732,685 | 945 | 2,126 | 59,988 | 4,393 | 256,819 | 217,976 | 1,100 | 108 |
| Raw SQL, bun:sqlite | 987,799 | 836 | 1,698 | 73,263 | 6,864 | 326,884 | 240,992 | 1,319 | 69 |
| Raw SQL, Blood | 357,201 | 577 | 902 | 35,059 | 3,964 | 151,244 | 119,237 | 449 | 24 |
| Marrow | 292,505 | 565 | 802 | 39,231 | 3,869 | 106,151 | 100,209 | 345 | 26 |
| Marrow records | 283,673 | 564 | 788 | 29,637 | 2,111 | 61,393 | 100,822 | 357 | 26 |
| Marrow with history | 290,000 | 556 | 792 | 37,715 | 3,758 | 35,988 | 39,827 | 237 | 26 |
| Marrow on libsqlite | **670,369** | **871** | 1,764 | 60,246 | **4,848** | 293,149 | 187,839 | 645 | 13 |
| Marrow records on libsqlite | 614,387 | **864** | 1,758 | 42,319 | 2,478 | 129,111 | 191,914 | 647 | 14 |
| Marrow with history on libsqlite | 661,344 | 851 | 1,805 | **60,869** | **4,875** | 87,054 | 119,201 | 394 | 20 |

What this says about Marrow:

- **Against Eloquent**, the C driver wins seven of eight workloads, six of them by 4.6 to 10 times. Eloquent is 10% faster at the count. The default driver wins those six by 1.7 to 5.6 times and loses the filtered page and the count.
- **Against Drizzle at its best**, prepared statements included, the C driver wins finding, eager loading and reading 1,000 books, and the filtered page is level. Drizzle wins the count by 8%, the update by 9%, one insert by 17% and 1,000 inserts by 36%.
- **The default driver**, written in Blood, wins eager loading and reading 1,000 books. It loses the other six to prepared Drizzle.
- **The filtered page and the count** are where Marrow does extra work: it skips trashed records and ignores case when it sorts. On the default driver the engine is slower there too, as the raw SQL rows show.
- **Inserts** also keep a revision and two timestamps, and return the saved record.

<details>
<summary>Latency in microseconds, p50 / p99</summary>

|  | Find by id | Filtered page | Count | Eager load | Read 1,000 | Update | Insert | Insert 1,000 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Eloquent | 15 / 41 | 1,221 / 2,422 | 512 / 769 | 136 / 250 | 1,435 / 2,704 | 15 / 55 | 25 / 37 | 7,962 / 13,698 |
| Drizzle, Node | 27 / 63 | 1,229 / 2,001 | 525 / 723 | 132 / 274 | 694 / 1,130 | 18 / 56 | 20 / 62 | 8,651 / 14,395 |
| Drizzle prepared, Node | 1.6 / 2.8 | 1,185 / 2,176 | 505 / 891 | 55 / 113 | 676 / 1,128 | 3.4 / 9.6 | 5.4 / 14 | 1,915 / 4,001 |
| Drizzle, Bun | 11 / 26 | 1,279 / 2,337 | 601 / 950 | 72 / 278 | 302 / 558 | 9.4 / 19 | 12 / 33 | 4,652 / 7,130 |
| Drizzle prepared, Bun | 1.3 / 3.3 | 1,245 / 2,093 | 576 / 866 | 32 / 124 | 283 / 578 | 2.7 / 5.6 | 4 / 12 | 1,122 / 1,970 |
| Raw SQL, PDO | 1.2 / 2.8 | 1,135 / 2,055 | 475 / 774 | 14 / 22 | 264 / 447 | 2.7 / 6 | 3.8 / 11 | 932 / 1,736 |
| Raw SQL, better-sqlite3 | 1.2 / 2 | 1,112 / 1,588 | 464 / 1,037 | 16 / 27 | 217 / 401 | 3 / 4.9 | 4.1 / 12 | 854 / 1,499 |
| Raw SQL, bun:sqlite | 1 / 1.7 | 1,239 / 2,675 | 581 / 1,141 | 12 / 34 | 142 / 303 | 2.6 / 4.4 | 3.7 / 12 | 720 / 1,504 |
| Raw SQL, Blood | 2.8 / 3.7 | 1,770 / 3,151 | 1,106 / 1,618 | 28 / 36 | 251 / 472 | 6.1 / 14 | 7.6 / 23 | 2,231 / 3,304 |
| Marrow | 3.4 / 6.3 | 1,765 / 3,782 | 1,247 / 2,250 | 26 / 43 | 257 / 302 | 8.5 / 25 | 9.3 / 25 | 2,833 / 4,585 |
| Marrow records | 3.5 / 5.8 | 1,791 / 3,389 | 1,249 / 1,986 | 34 / 44 | 462 / 847 | 15 / 41 | 9.1 / 26 | 2,783 / 3,673 |
| Marrow with history | 3.4 / 8.5 | 1,788 / 2,777 | 1,254 / 2,948 | 26 / 71 | 261 / 406 | 26 / 56 | 25 / 48 | 4,129 / 6,945 |
| Marrow on libsqlite | 1.5 / 2.1 | 1,205 / 2,460 | 561 / 1,143 | 16 / 37 | 207 / 482 | 3 / 10 | 5 / 12 | 1,522 / 4,597 |
| Marrow records on libsqlite | 1.6 / 4.2 | 1,212 / 1,909 | 557 / 762 | 23 / 31 | 405 / 616 | 7.2 / 17 | 4.9 / 13 | 1,527 / 3,011 |
| Marrow with history on libsqlite | 1.5 / 1.8 | 1,213 / 2,428 | 551 / 1,095 | 16 / 47 | 207 / 376 | 9.7 / 24 | 7.5 / 20 | 2,462 / 4,623 |

</details>

<details>
<summary>Versions</summary>

- Eloquent: PHP 8.5.14, illuminate/database v13.50.0, SQLite 3.54.1
- Drizzle, Node: drizzle-orm 0.45.4, Node 26.15.1, better-sqlite3 13.2.0, SQLite 3.54.1
- Drizzle prepared, Node: drizzle-orm 0.45.4, Node 26.15.1, better-sqlite3 13.2.0, SQLite 3.54.1
- Drizzle, Bun: drizzle-orm 0.45.4, Bun 1.5.0, bun:sqlite, SQLite 3.54.1
- Drizzle prepared, Bun: drizzle-orm 0.45.4, Bun 1.5.0, bun:sqlite, SQLite 3.54.1
- Raw SQL, PDO: PHP 8.5.14, PDO, SQLite 3.54.1
- Raw SQL, better-sqlite3: Node 26.15.1, better-sqlite3 13.2.0, SQLite 3.54.1
- Raw SQL, bun:sqlite: Bun 1.5.0, bun:sqlite, SQLite 3.54.1
- Raw SQL, Blood: Blood 0.0.28, sql.sqlite, bsqlite
- Marrow: Marrow 0.1.0, Blood 0.0.28, sql.sqlite, bsqlite
- Marrow records: Marrow 0.1.0, Blood 0.0.28, sql.sqlite, bsqlite
- Marrow with history: Marrow 0.1.0, Blood 0.0.28, sql.sqlite, bsqlite
- Marrow on libsqlite: Marrow 0.1.0, Blood 0.0.28, libsqlite, SQLite 3.54.1
- Marrow records on libsqlite: Marrow 0.1.0, Blood 0.0.28, libsqlite, SQLite 3.54.1
- Marrow with history on libsqlite: Marrow 0.1.0, Blood 0.0.28, libsqlite, SQLite 3.54.1

</details>

## What is measured

In each round, every contender gets a new process and a fresh copy of the [seed database](seed.ts) with 1,000 authors and 20,000 books. The timer covers the database call, decoding the result and computing its checksum. It excludes startup, schema setup, random draws, warmup and printing. The benchmark measures a single client with no HTTP requests or page rendering.

| Workload | One operation |
| --- | --- |
| `find` | Read one book by primary key |
| `page` | Read 25 in-print books within an inclusive price range, ordered by title, with a varying offset |
| `count` | Count all books matching the same filter |
| `eager` | Read 25 books in ID order with their authors |
| `read` | Load 1,000 complete books in ID order |
| `update` | Change one book's price and `updated_at` by ID |
| `insert` | Insert one book with timestamps in its own transaction |
| `insert_many` | Insert 1,000 books in one transaction |

The [runner](run.ts) prints Markdown tables and writes `bench/out/results.json`, including the fastest and slowest rounds. Throughput is the median of the per-round operations per second. Latency percentiles pool the timed samples across rounds. Peak memory is the largest resident set of the whole process across timed runs, including the runtime and samples.

## What stays the same

- Contenders run one at a time in one container, using the same CPUs and a database file on tmpfs. Connections use WAL, foreign keys, `synchronous = NORMAL` and `PRAGMA cache_size = -16000` (about 16 MB).
- Before timing, the runner compares the full transcripts and final book counts. It checks sample counts and checksums during timing, then checks integrity and foreign keys with C SQLite after each run.
- Each workload starts from the same random sequence and warms up separately. Reads precede writes. The runner rotates the order of contenders between rounds.

## What differs

| Marrow mode | Blood driver | C driver | Reads and updates |
| --- | --- | --- | --- |
| Typed | `marrow` | `marrow-c` | Decode into structs and update with one statement |
| Records | `marrow-records` | `marrow-c-records` | Read string maps, then find and save the entire record for an edit, checking its revision |
| History | `marrow-history` | `marrow-c-history` | Read structs and store a snapshot for every write. Updates also read the matching record |

All six variants skip trashed records, sort titles without regard to ASCII case and break ties by ID. The seed has no trashed rows and uses unique, consistently capitalized titles, so the extra work leaves the results unchanged. Marrow tracks revisions even with history off. Inserts return full records. For `insert_many`, Marrow calls `save_all` once and shares a timestamp across the batch.

- **Engines.** The default Blood driver and raw Blood use `bsqlite`, written in Blood. [libsqlite](../libsqlite/README.md) and PHP load a C library built from better-sqlite3's SQLite source and options. Bun has its own build. There is no raw libsqlite row.
- **Queries.** Marrow reuses prepared statements. Drizzle runs with and without explicit preparation on both Node and Bun. Marrow loads authors in a second query. The raw SQL joins limit books in a subquery to avoid sorting the whole join on `bsqlite`.
- **Inserting 1,000.** Every contender puts 20 books in one statement, which was the best or close to the best of 10, 20, 50, 200 and 1,000 for each of them. Marrow does this by itself. Eloquent uses `fillAndInsert`, which returns no models.
- **Models.** Eloquent runs with `illuminate/database` alone, without the Laravel application or model events. It casts attributes lazily, so reading only an ID for the checksum can skip conversions. PHP runs with OPcache and JIT enabled.

## Add a contender

1. Add a program and register its unique `id`, display `name` and `command` array in [contenders.json](contenders.json). Put any fixed arguments after the executable in that array.
2. Include the program and its dependencies in the [image](Dockerfile). For Blood, add a file in `blood/` with a `pub fn main` in the namespace matching the filename under `bench`. The build produces `/bench/blood/<filename without extension>`. Reuse the [Blood harness](blood/harness.blood) as [Marrow](blood/marrow.blood) and [raw SQL](blood/raw.blood) do.
3. Run one round with the new ID and an existing baseline selected together. Both must return the same transcript and checksums.

The runner appends `transcript <database>` or `bench <database> <workload>:<warmup>:<ops>...` to the command. Use the supplied database, write only protocol output to stdout and exit with zero on success.

### Parameters

Every workload starts a new sequence from `state = 1`. Each number is `state = state * 48271 % 2147483647`. Every operation, warmup included, draws `a` and then `b`.

| Workload | Arguments | Result |
| --- | --- | --- |
| `find` | `id = 1 + a % 20000` | The book |
| `page` | `low = 5 + a % 40`, `high = low + 40`, `offset = b % 40 * 25` | Books |
| `count` | `low`, `high` as above | The count |
| `eager` | Books with `id > a % 19975`, by id | Books with authors |
| `read` | Books with `id > a % 19000`, by id | Books |
| `update` | `id = 1 + a % 20000`, `price = (500 + b % 9500) / 100` | Changed rows |
| `insert` | `title = "New book <a>"`, `author_id = 1 + a % 1000`, `price` as above, `in_print = b % 2 == 0`, `published = "2024-01-15"` | The new id |
| `insert_many` | 1,000 of those, with `a + i` and `b + i` for `i` from 0 | The last new id |

### `bench` output

Print one JSON object per line. The first object has an `about` string listing versions. Each subsequent object reports one step in order, with the workload name in `workload`, its checksum in `sum` and a timing array in `ns`. The array holds one duration in nanoseconds per timed operation. The checksum includes warmup. Add numbers directly, use the ID for a book, and use the length plus the last ID for a list.

The [tested step](blood/marrow_tests.blood) `find:0:2` looks up IDs 8,272 and 14,887. Its checksum is 23,159 and it returns two durations.

### `transcript` output

One line per result, cells joined with `|`, starting with a label. The runner prints the first 16 hex digits of the SHA-256 digest and compares the full text.

1. Draw `a` and `b` five times from one sequence. For each pair, run `find`, `page`, `count`, `eager` and `update`, then print the updated book as `updated`. Run `insert`, then print the new book as `inserted`.
2. With the last pair, run `read` and `insert_many`, print the last new book as `inserted`, then run `count`.

A book is `id|title|author_id|cents|in_print|published|created_at|updated_at`, with the price in whole cents and `in_print` as 0 or 1. `eager` lines go on with `id|name|country|created_at|updated_at` of the author. Timestamps are `YYYY-MM-DD HH:MM:SS`. Print `now` for any from 2026 on, because it was written by this run.
