# ORM benchmark

Compare [Marrow](../marrow/README.md), Laravel Eloquent and Drizzle on eight SQLite workloads. Raw SQL runs on PDO, better-sqlite3, bun:sqlite and Blood's `sql.sqlite` give a baseline for each platform.

Run `bench/run.sh` from the repository root with Docker. It builds the image and runs 15 rounds by default. Use `--rounds 1` for a smoke test or `--only` with a comma-separated list of [contender IDs](contenders.json) to run a subset. Set `BENCH_CPUS` to choose the CPUs (default `2,3`). Use a quiet machine for comparisons.

## Results

Measured on 1 January 2027 on an Apple M5 in Docker, with 15 rounds on two CPU cores. The table shows operations per second, so higher is better. The fastest ORM of each column is bold. Raw SQL is there for comparison.

|  | Find by id | Filtered page | Count | Eager load | Read 1,000 | Update | Insert | Insert 1,000 | Peak MB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Eloquent | 71,459 | 907 | 2,087 | 7,551 | 725 | 65,471 | 40,304 | 47 | 55 |
| Drizzle, Node | 34,049 | 899 | 2,039 | 7,949 | 1,488 | 53,655 | 47,129 | 57 | 335 |
| Drizzle prepared, Node | 593,756 | **939** | **2,139** | 19,591 | 1,584 | 285,632 | 178,332 | 425 | 127 |
| Drizzle, Bun | 81,543 | 857 | 1,758 | 14,016 | 3,421 | 103,000 | 78,233 | 116 | 92 |
| Drizzle prepared, Bun | 601,788 | 875 | 1,835 | 31,709 | 3,644 | **342,330** | **233,572** | **848** | 75 |
| Raw SQL, PDO | 866,817 | 964 | 2,159 | 71,469 | 3,827 | 343,817 | 245,316 | 873 | 35 |
| Raw SQL, better-sqlite3 | 793,760 | 962 | 2,203 | 60,158 | 4,510 | 219,133 | 221,447 | 683 | 108 |
| Raw SQL, bun:sqlite | 994,662 | 883 | 1,822 | 77,343 | 7,223 | 358,172 | 254,176 | 1,152 | 68 |
| Raw SQL, Blood | 333,292 | 617 | 970 | 37,133 | 4,225 | 148,410 | 119,465 | 181 | 24 |
| Marrow | 271,898 | 569 | 874 | 37,202 | 4,144 | 108,572 | 97,961 | 233 | 26 |
| Marrow records | 259,080 | 563 | 876 | 29,724 | 2,367 | 60,493 | 98,240 | 234 | 26 |
| Marrow with history | 271,316 | 569 | 875 | 37,151 | 4,126 | 36,773 | 39,486 | 173 | 26 |
| Marrow on libsqlite | **675,447** | 783 | 1,878 | **55,666** | **4,904** | 290,327 | 179,335 | 402 | 15 |
| Marrow records on libsqlite | 614,406 | 772 | 1,868 | 41,301 | 2,615 | 126,995 | 180,438 | 401 | 15 |
| Marrow with history on libsqlite | 674,687 | 784 | 1,878 | 55,511 | 4,881 | 86,770 | 118,030 | 297 | 21 |

What this says about Marrow:

- **Against Eloquent**, it wins six of eight workloads with either driver. With the C driver those six are 4 to 9 times as fast. Eloquent is faster at the filtered page and the count.
- **Against Drizzle at its best**, prepared statements included, the C driver wins finding, eager loading and reading 1,000 books. Drizzle wins the filtered page, the count, the update and both inserts.
- **The default driver**, written in Blood, wins eager loading and reading 1,000 books. It loses the other six to prepared Drizzle.
- **The filtered page and the count** are where Marrow does extra work: it skips trashed records and ignores case when it sorts. On the default driver the engine is slower there too, as the raw SQL rows show.

<details>
<summary>Latency in microseconds, p50 / p99</summary>

|  | Find by id | Filtered page | Count | Eager load | Read 1,000 | Update | Insert | Insert 1,000 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Eloquent | 14 / 19 | 1,128 / 1,553 | 478 / 541 | 132 / 150 | 1,376 / 1,481 | 15 / 28 | 24 / 42 | 21,085 / 23,119 |
| Drizzle, Node | 26 / 44 | 1,143 / 1,542 | 489 / 539 | 122 / 208 | 651 / 878 | 17 / 27 | 19 / 33 | 16,575 / 25,089 |
| Drizzle prepared, Node | 1.6 / 2.1 | 1,100 / 1,475 | 467 / 509 | 50 / 97 | 615 / 796 | 3.1 / 4.3 | 5 / 12 | 2,272 / 5,415 |
| Drizzle, Bun | 11 / 20 | 1,199 / 1,582 | 569 / 608 | 67 / 225 | 279 / 470 | 8.7 / 17 | 11 / 24 | 8,626 / 9,248 |
| Drizzle prepared, Bun | 1.3 / 2 | 1,179 / 1,558 | 544 / 676 | 29 / 57 | 267 / 451 | 2.5 / 3.8 | 3.8 / 11 | 1,154 / 3,255 |
| Raw SQL, PDO | 1.1 / 1.3 | 1,073 / 1,423 | 462 / 508 | 14 / 19 | 261 / 295 | 2.6 / 3 | 3.7 / 9.7 | 1,121 / 1,456 |
| Raw SQL, better-sqlite3 | 1.1 / 1.7 | 1,073 / 1,440 | 454 / 486 | 16 / 25 | 213 / 390 | 3 / 4.4 | 4.1 / 11 | 1,395 / 1,914 |
| Raw SQL, bun:sqlite | 1 / 1.7 | 1,165 / 1,540 | 546 / 589 | 12 / 28 | 135 / 267 | 2.4 / 3.3 | 3.5 / 10 | 824 / 1,332 |
| Raw SQL, Blood | 3 / 3.3 | 1,642 / 2,062 | 1,033 / 1,132 | 27 / 34 | 236 / 263 | 6.1 / 13 | 7.6 / 16 | 5,499 / 5,925 |
| Marrow | 3.6 / 4 | 1,783 / 2,193 | 1,142 / 1,219 | 27 / 41 | 242 / 266 | 8.5 / 18 | 9.5 / 17 | 4,269 / 4,771 |
| Marrow records | 3.8 / 4.3 | 1,796 / 2,218 | 1,140 / 1,266 | 34 / 41 | 422 / 460 | 16 / 29 | 9.5 / 17 | 4,270 / 4,751 |
| Marrow with history | 3.7 / 4.4 | 1,782 / 2,182 | 1,142 / 1,247 | 27 / 33 | 242 / 269 | 26 / 45 | 26 / 35 | 5,678 / 6,456 |
| Marrow on libsqlite | 1.5 / 1.6 | 1,306 / 1,792 | 533 / 569 | 18 / 28 | 204 / 228 | 3.1 / 7.5 | 5.2 / 11 | 2,455 / 2,828 |
| Marrow records on libsqlite | 1.6 / 1.8 | 1,330 / 1,824 | 537 / 570 | 24 / 34 | 384 / 419 | 7.2 / 12 | 5.2 / 11 | 2,466 / 4,145 |
| Marrow with history on libsqlite | 1.5 / 1.6 | 1,307 / 1,790 | 533 / 566 | 18 / 24 | 204 / 241 | 9.6 / 19 | 7.5 / 16 | 3,310 / 3,933 |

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
