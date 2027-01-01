<p align="center">
  <img src="docs/logo.svg" width="420" alt="The Filament wordmark dripping with blood">
</p>

<h1 align="center">Tungsten</h1>

<p align="center"><b>FilamentPHP, but with Blood.</b></p>

> [!WARNING]
> This is an unofficial fan port made for fun. It is not affiliated with or endorsed by the [Filament](https://filamentphp.com) team, and the logo is a bloody edit of theirs. For real work, use [the real thing](https://github.com/filamentphp/filament).

Tungsten ports Filament's admin panels to [Blood](https://blood-lang.org). You describe your resources in Blood and get a native server that renders the whole panel. There is no PHP and no JavaScript framework: one small script makes menus, dialogs and dates nicer, and everything still works without it. The name comes from the metal in light bulb filaments.

<p align="center">
  <img src="docs/film.gif" width="640" alt="The filament of a light bulb glows and becomes the logo. Then the demo panel: the dashboard, tabs and groups, a list filtered by a sentence, and a change that appears in a second window">
</p>

The film is [written in Blood](film/README.md) too.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/dashboard-dark.png">
  <img src="docs/dashboard-light.png" alt="The demo dashboard, with a date filter, stats, a line chart and a doughnut chart">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/projects-dark.png">
  <img src="docs/projects-light.png" alt="The projects table in the demo panel, grouped by client, with tabs, inline editing and totals">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/invoice-dark.png">
  <img src="docs/invoice-light.png" alt="The first of three steps to create an invoice, with buttons that create a missing client or project">
</picture>

## Try it

Install [Blood](https://blood-lang.org). This was built with 0.0.28, and Blood changes a lot between versions.

```sh
git clone https://github.com/khrnchn/tungsten.git
cd tungsten
make run
```

Open <http://127.0.0.1:8789/admin> and sign in. The first run creates one account per role and prints their passwords in the terminal, once. They go with the demo data in `.build/panel.db`. Delete that file and the folder `.build/panel.db.uploads` to start again with new ones.

| Variable | What it sets |
| --- | --- |
| `FILAMENT_ADMIN_KEY` | Setup key for the first administrator, see below. One is made up and printed if this is empty |
| `FILAMENT_PORT` | Port, 8789 by default |
| `FILAMENT_DATA` | Path of the SQLite database, `.build/panel.db` with `make run` |
| `FILAMENT_UPLOADS` | Folder of uploaded files, the database path with `.uploads` added by default |
| `FILAMENT_SEED` | Set to `0` to start without demo data and demo accounts |
| `FILAMENT_AI_KEY` | Key of your AI provider. Without one the assistant is off |
| `FILAMENT_AI_PROVIDER` | `gemini`, `anthropic` or `openai`, `gemini` by default. `openai` also covers servers that speak its chat completions format |
| `FILAMENT_AI_MODEL` | Model to ask. Only `openai` has no default |
| `FILAMENT_AI_URL` | Address to post requests to, if it is not the provider's own. It must use HTTPS |

The database stores the names of uploaded files, and the folder holds the files themselves. To back up, stop the panel and copy the database and that folder together. Restore both from the same copy: the panel deletes files at the start that no record names.

## Accounts and roles

A database without accounts asks for its first administrator. Only someone with the setup key from the terminal can create it, and the key does nothing after that.

| Role | What it may do |
| --- | --- |
| Administrator | Everything, including the Users page |
| Editor | Read, create and edit |
| Viewer | Read |

Administrators create and disable accounts on the Users page. They set roles there, and temporary passwords that must be changed at the next sign-in. The last active administrator cannot be disabled or given another role. Everyone can change their own name, email and password in their profile, and sign out their other browsers.

A resource can replace these rules with its own policy. This one lets editors delete tasks, but only finished ones:

```blood
policy: .Some(policy().allow_all("Administrator")
    .allow("Editor", [.List, .View, .Create, .Edit, .Delete])
    .when("Editor", .Delete, "status", .Is("Done"))
    .allow("Viewer", [.List, .View])),
```

Use `.only("Editor", "owner", .Me)` to show people nothing but records that hold their own account ID.

## The assistant

Set `FILAMENT_AI_KEY` and the panel gets an Assistant page. It reads what the signed-in account may read, and the policies above decide every step. A change waits as a proposal that shows each field before and after, and only the person who asked can confirm it, once and within ten minutes. Conversations stay in memory and end with the session. An account may ask 20 questions in ten minutes, counting the sentences above lists.

Questions, and the records needed to answer them, go to the provider you chose. Your account ID and role go along. Passwords, hidden inputs, other accounts, sessions and notifications never do.

## A resource

```blood
Resource {
    slug: "clients", icon: "clients", singular: "client", plural: "Clients", title: "name",
    fields: [
        field("name", "Client name", "text").required().limit(100),
        field("email", "Email", "email").required().limit(254),
    ],
    columns: [
        column("name", "Client").searchable().sortable(),
        column("email", "Email").searchable().sortable(),
    ],
}
```

That gives you list, create, edit, view and delete pages. The full example is in [`filament/demo.blood`](filament/demo.blood).

## The database

Records live in SQLite, with one table per resource and one column per field. New fields get their columns on the next start. The ORM is its own package, [Marrow](marrow/README.md):

```blood
app.schema.query("projects").filter("status", "Active").between("budget", "5000", "").sort("name").limit(10).get()?
```

Operations per second on SQLite, on an Apple M5 in Docker. Higher is better, and Drizzle is the fastest of its four setups for each row:

| | Eloquent | Drizzle | Marrow | Marrow with C SQLite |
| --- | ---: | ---: | ---: | ---: |
| Find by ID | 71,459 | 601,788 | 271,898 | **675,447** |
| 25 records with their parents | 7,551 | 31,709 | 37,202 | **55,666** |
| Read 1,000 records | 725 | 3,644 | 4,144 | **4,904** |
| Update one | 65,471 | **342,330** | 108,572 | 290,327 |
| Insert one | 40,304 | **233,572** | 97,961 | 179,335 |
| Insert 1,000 | 47 | **848** | 233 | 402 |
| Filtered, sorted page | 907 | **939** | 569 | 783 |
| Count with a filter | 2,087 | **2,139** | 874 | 1,878 |

The panel uses the driver of the plain Marrow column, which needs no C code. It also reads records as string maps and keeps a history of every change, so it is slower than this table. [How this was measured](bench/README.md), and how to repeat it.

## What works

- **Tables:** search, sort, filters, list tabs, groups that collapse, totals, inline editing, reordering, column types, paging, and CSV or Excel export with the columns you choose
- **Forms:** step-by-step forms, tabs, sections, column layouts, repeaters, tags, multi-selects, markdown, a rich text editor, file and image uploads, and validation on the server
- **Linked records:** options that follow another field, search on the server for long lists, and a dialog to create a missing one
- **Many-to-many links:** pick several records in one field, filter by them, show them as badges or a count, and keep details on each link
- **Detail pages:** badges, icons, colors, images, copy buttons and repeated rows, in the same layout as the form
- **Actions:** custom actions that ask for input, row menus, bulk actions on one page or on every match, replicate, and import from CSV or Excel with a preview
- **Resources:** relation tables in tabs with attach and detach, trash and restore, and a policy per role and record
- **Dashboard:** stats, line, bar and doughnut charts, table widgets, a filter and custom pages
- **Accounts:** sign-in with a password, roles, a users page, a profile page and a list of open sessions
- **Assistant:** answers questions about your records and proposes changes that you confirm, with your own AI key. A sentence above a list becomes its filters
- **Panel:** notifications, navigation groups and badges, accent color (any hex, or `"blood"` for the reds of the logo), light and dark themes, and search across all resources
- **Live updates:** a change shows on every other open page that lists it, usually within half a second, and links swap the page in place. A page with unsaved input, an open menu or a selection shows a notice instead. Each session gets four live pages at a time
- **Safety:** CSRF checks, stale edit detection, and a change history with undo

Not here yet: files inside rich text, nested repeaters, password reset by email, two-factor sign-in, roles of your own, and plenty more of [Filament's component catalogue](https://filamentphp.com/docs).

## Before you use it

Do not put this on the internet. It listens on your own machine only and has no HTTPS. Passwords, also those in password fields of your resources, are stored as Argon2id hashes and session tokens as SHA-256, but Blood itself is pre-alpha, and its authors say not to use its cryptography in production.

## Development

`make check` runs the typecheck, lint, project rules and tests. The rules are in [`rules.sh`](rules.sh), and each one says how to fix what it finds. Some tests use fixtures copied from Filament's own conformance suite.

The earlier TypeScript version of this repo is in the git history, up to commit `7e394a1`.

## License

MIT. Filament is copyright its authors, see [LICENSE.md](LICENSE.md).
