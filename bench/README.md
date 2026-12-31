# ORM benchmark

Compare [Marrow](../marrow/README.md), Laravel Eloquent and Drizzle on eight SQLite workloads. Raw SQL runs on PDO, better-sqlite3, bun:sqlite and Blood's `sql.sqlite` give a baseline for each platform.

Run `bench/run.sh` from the repository root with Docker. It builds the image and runs 15 rounds by default. Use `--rounds 1` for a smoke test or `--only` with a comma-separated list of [contender IDs](contenders.json) to run a subset. Set `BENCH_CPUS` to choose the CPUs (default `2,3`). Use a quiet machine for comparisons.

## Results

<!-- Result table from bench/run.sh -->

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

All six variants skip trashed records, sort titles without regard to ASCII case and break ties by ID. The seed has no trashed rows and uses unique, consistently capitalized titles, so the extra work leaves the results unchanged. Marrow tracks revisions even with history off. Inserts return full records. For `insert_many`, Marrow calls `save_all` once and shares a timestamp across the batch. The other contenders call their insert operation for each book.

- **Engines.** The default Blood driver and raw Blood use `bsqlite`, written in Blood. [libsqlite](../libsqlite/README.md) and PHP load a C library built from better-sqlite3's SQLite source and options. Bun has its own build. There is no raw libsqlite row.
- **Queries.** Marrow reuses prepared statements. Drizzle runs with and without explicit preparation on both Node and Bun. Marrow loads authors in a second query. The raw SQL joins limit books in a subquery to avoid sorting the whole join on `bsqlite`.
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
