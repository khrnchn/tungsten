<p align="center">
  <img src="docs/logo.svg" width="420" alt="The Filament wordmark dripping with blood">
</p>

<h1 align="center">Tungsten</h1>

<p align="center"><b>FilamentPHP, but with Blood.</b></p>

> [!WARNING]
> This is an unofficial fan port made for fun. It is not affiliated with or endorsed by the [Filament](https://filamentphp.com) team, and the logo is a bloody edit of theirs. For real work, use [the real thing](https://github.com/filamentphp/filament).

Tungsten ports Filament's admin panels to [Blood](https://blood-lang.org). You describe your resources in Blood and get a native server that renders the whole panel. There is no PHP and no JavaScript. The name comes from the metal in light bulb filaments.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/dashboard-dark.png">
  <img src="docs/dashboard-light.png" alt="The demo dashboard, with a date filter, stats, a line chart and a doughnut chart">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/projects-dark.png">
  <img src="docs/projects-light.png" alt="The projects table in the demo panel, with inline editing, filters, icons and tags">
</picture>

## Try it

Install [Blood](https://blood-lang.org). This was built with 0.0.28, and Blood changes a lot between versions.

```sh
git clone https://github.com/khrnchn/tungsten.git
cd tungsten
make run
```

Open <http://127.0.0.1:8789/admin> and sign in with the admin key printed in the terminal. The demo data goes to `.build/panel.json`. Delete that file to start again.

| Variable | What it sets |
| --- | --- |
| `FILAMENT_ADMIN_KEY` | Administrator key. A new one is made on every run if this is empty |
| `FILAMENT_EDITOR_KEY` | Editor key. Editors can create and edit, but not delete |
| `FILAMENT_VIEWER_KEY` | Viewer key. Viewers can only read |
| `FILAMENT_PORT` | Port, 8789 by default |
| `FILAMENT_DATA` | Path of the data file |
| `FILAMENT_SEED` | Set to `0` to start without demo data |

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

## What works

- **Tables:** search, sort, filters, grouping, totals, inline editing, column types, paging and CSV export
- **Forms:** tabs, sections, repeaters, tags, multi-selects, markdown, fields that depend on other fields, and validation on the server
- **Actions:** custom actions that ask for input, bulk actions, replicate and CSV import
- **Resources:** relation tables with attach and detach, trash and restore, and access per role
- **Dashboard:** stats, line, bar and doughnut charts, table widgets, a filter and custom pages
- **Panel:** notifications, navigation groups and badges, accent color, light and dark themes, and search across all resources
- **Safety:** CSRF checks, stale edit detection, and a change history with undo

Not here yet: file uploads, a rich text editor, nested repeaters, user accounts, a real database, and plenty more of [Filament's component catalogue](https://filamentphp.com/docs).

## Before you use it

Do not put this on the internet. It listens on your own machine only, sign-in is a shared key per role, and all data lives in one JSON file. Blood itself is pre-alpha, and its authors say not to use its cryptography in production.

## Development

`make check` runs the typecheck, lint and tests. Some tests use fixtures copied from Filament's own conformance suite.

The earlier TypeScript version of this repo is in the git history, up to commit `7e394a1`.

## License

MIT. Filament is copyright its authors, see [LICENSE.md](LICENSE.md).
