<p align="center">
  <img src="docs/logo.svg" width="420" alt="The Filament wordmark dripping with blood">
</p>

<h1 align="center">Tungsten</h1>

<p align="center"><b>FilamentPHP, but with Blood.</b></p>

> [!WARNING]
> This is an unofficial fan port made for fun. It is not affiliated with or endorsed by the [Filament](https://filamentphp.com) team, and the logo is a bloody edit of theirs. For real work, use [the real thing](https://github.com/filamentphp/filament).

Tungsten ports Filament's admin panels to [Blood](https://blood-lang.org). You describe your resources in Blood and get a native server that renders the whole panel. There is no PHP and no JavaScript. The name comes from the metal in light bulb filaments.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/projects-dark.png">
  <img src="docs/projects-light.png" alt="The projects table in the demo panel, with search, filters, status badges and row links">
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

- **Tables:** search, sort, filters, grouping, totals, paging and CSV export
- **Forms:** 16 input types, validation on the server and fields that depend on other fields
- **Resources:** relationships, custom actions, bulk delete and record scopes per role
- **Dashboard:** stats, a chart and latest records, plus search across all resources
- **Safety:** CSRF checks, stale edit detection and revision history

Not here yet: file uploads, a real database, and most of [Filament's component catalogue](https://filamentphp.com/docs). More is on the way.

## Before you use it

Do not put this on the internet. It listens on your own machine only, sign-in is a shared key per role, and all data lives in one JSON file. Blood itself is pre-alpha, and its authors say not to use its cryptography in production.

## Development

`make check` runs the typecheck, lint and tests. Some tests use fixtures copied from Filament's own conformance suite.

The earlier TypeScript version of this repo is in the git history, up to commit `7e394a1`.

## License

MIT. Filament is copyright its authors, see [LICENSE.md](LICENSE.md).
