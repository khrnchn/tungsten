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

Open <http://127.0.0.1:8789/admin> and sign in. The first run creates one account per role and prints their passwords in the terminal, once. They go with the demo data in `.build/panel.db`. Delete that file, `.build/panel.db.key` and the folder `.build/panel.db.uploads` to start again with new ones.

| Variable | What it sets |
| --- | --- |
| `FILAMENT_ADMIN_KEY` | Setup key for the first administrator, see below. One is made up and printed if this is empty |
| `FILAMENT_PORT` | Port, 8789 by default |
| `FILAMENT_DATA` | Path of the SQLite database, `.build/panel.db` with `make run` |
| `FILAMENT_UPLOADS` | Folder of uploaded files, the database path with `.uploads` added by default |
| `FILAMENT_KEY_FILE` | File with the key for two-factor secrets, the database path with `.key` added by default. The first start makes it |
| `FILAMENT_URL` | Public address of the panel, such as `https://panel.example.com`, if a proxy on this machine serves it. Links in emails start with it |
| `FILAMENT_MAIL_HOST` | Mail server for password resets, see below. Without one nobody can ask for a reset |
| `FILAMENT_TEAMS` | Set to `1` for the demo with two teams, see below. Give it a database of its own |
| `FILAMENT_SEED` | Set to `0` to start without demo data and demo accounts |
| `FILAMENT_AI_KEY` | Key of your AI provider. Without one the assistant is off |
| `FILAMENT_AI_PROVIDER` | `gemini`, `anthropic` or `openai`, `gemini` by default. `openai` also covers servers that speak its chat completions format |
| `FILAMENT_AI_MODEL` | Model to ask. Only `openai` has no default |
| `FILAMENT_AI_URL` | Address to post requests to, if it is not the provider's own. It must use HTTPS |

The database stores the names of uploaded files, and the folder holds the files themselves. To back up, stop the panel and copy the database and that folder together. Restore both from the same copy: the panel deletes files at the start that no record names. Back up the key file as well, but somewhere else.

## Accounts and roles

A database without accounts asks for its first administrator. Only someone with the setup key from the terminal can create it, and the key does nothing after that.

| Role | What it may do |
| --- | --- |
| Administrator | Everything, including the Users and Roles pages |
| Editor | Read, create and edit |
| Viewer | Read |

Administrators create and disable accounts on the Users page. They set roles there, and temporary passwords that must be changed at the next sign-in. The last active administrator cannot be disabled or given another role. Everyone can change their own name, email and password in their profile, and sign out their other browsers.

### Roles of your own

Name more roles in code with `Panel { roles: ["Author"], .. }`, then use them in policies, pages and links. Without a policy that mentions it, such a role gets nothing. Administrators can also make roles in the panel, on the Roles page next to Users. Each one lists what it may do on every resource, and which restricted pages it may open.

| A role made in the panel | |
| --- | --- |
| Most it can get | What administrators may do on that resource. It never reaches the Users and Roles pages. |
| Based on | A role in code, but not Administrator. It gives no rights. Its limits on records (`only`, `when`, `unless`, `scope_key`) and its links apply. |
| Rights its base lacks | They bring the limits that code puts on them for any other role. For the list, opening records and exports, those limits narrow the whole list. |
| What needs what | Everything needs the list, and all but Create needs opening records. Saving adds what is missing. |
| Linked records | A record can only be saved by someone who sees the list of what it links to. |
| Changes | They count from the next request. Open pages reload, and a running conversation with the assistant ends. |
| Deleting | Only when nobody has the role, not even a disabled account. An account whose role is missing can only sign out. |

In code outside this package, `Account.role` holds the name of a role in code, or `#` and a number for a role made in the panel. The number survives a new name, and role names in code cannot start with `#`.

With teams, roles belong to the whole panel, so every administrator sees the names and rights of all roles. Only an administrator of all the teams that its holders are in can change or delete one.

### Teams

One panel can serve several teams that never see each other's records. Say what a team is made of, then name the column that holds the team of each record:

```
Panel {
    tenancy: .Some(Tenancy { resource: team_resource(), registration: true }),
    resources: [
        Resource { slug: "projects", owned_by: "team_id", .. },
        Resource { slug: "holidays", shared: true, .. },
    ],
    ..
}
```

- **Setup:** `owned_by` is not a field. The panel adds the column, fills it in from the address and never changes it. A resource without an owner must say that it is `shared`, or the panel does not start. A shared resource cannot link to one that belongs to a team.
- **Addresses:** each page names its team, as in `/admin/2/projects`. A team you are not in and one that does not exist give the same 404.
- **Members:** an account can be in any number of teams. Administrators choose them on the Users page, and the switcher at the top of the sidebar moves between them. Someone without a team sees a page that says so.
- **Administrators see their own teams only.** They are not above the teams. Their Users page lists the people they share a team with, and those who are in none. They cannot change the role, password or access of someone who is also in a team they are not in. Every team keeps at least one active administrator.
- **New teams:** with `registration`, whoever may create the team resource can start one. Without it, create teams in code with `app.schema.save` and `app.accounts.join`. The first team of a new panel needs one of the two.
- **Unique values** count within a team. Email addresses of accounts stay unique in the whole panel, so the Users page does say when an address is taken.
- **Shared records** are the same for everyone, including their history and who changed them.
- **Existing data:** records from before `owned_by` have no team and stay hidden until you fill in the column.

`FILAMENT_TEAMS=1 FILAMENT_DATA=.build/teams.db make run` starts the demo with two teams. The administrator is in both, the editor in the first and the viewer in the second.

### Two-factor sign-in

Anyone can add an authenticator app in their profile, with their password and a first code. The panel then asks for a code after every password, and no session exists before that code is right. Eight recovery codes, shown once, each replace one code for someone without their phone. Adding, removing or renewing any of this signs out the other browsers of that account.

- A code works once, and for at most 90 seconds. Five wrong ones close the second step for that account for up to 15 minutes. A browser that signed in before has five tries of its own.
- An administrator can turn it off on the Users page for someone who lost their phone. That person gets a notification.
- `Panel { require_two_factor: true }` lets nobody past the setup page without it.

What someone learns from a stolen database file:

| In the file | What it gives away |
| --- | --- |
| Names, email addresses, roles and your records | Everything, they are not encrypted |
| Passwords | Argon2id hashes, so weak passwords can still be guessed |
| Secrets of authenticator apps | Nothing without the key file. They are encrypted with AES-256-GCM |
| Recovery codes, sessions and reset links | SHA-256 of long random values, which cannot be guessed |

Someone with both the database and the key file can make valid codes, which is why the two belong in different backups. Without the key file, codes from apps are refused and only recovery codes work. An administrator can then turn it off for each person, who sets it up again.

### Password reset by email

With a mail server the sign-in page shows "Forgot password?". The answer is the same for known and unknown addresses, and the email goes out afterwards. Its link works once and for an hour, and a newer one replaces it. A new password ends all sessions of the account, and a second factor is still asked for. Each address gets five requests an hour and the whole panel 60, so someone who uses those up blocks resets for everybody until the hour is over.

```sh
FILAMENT_URL=https://panel.example.com
FILAMENT_MAIL_HOST=smtp.example.com
FILAMENT_MAIL_FROM=panel@example.com
FILAMENT_MAIL_USER=panel
FILAMENT_MAIL_PASSWORD=...
```

| Variable | What it sets |
| --- | --- |
| `FILAMENT_MAIL_PORT` | Port, 587 by default |
| `FILAMENT_MAIL_SECURITY` | `starttls` by default, or `tls` from the first byte, the default on port 465. `none` works only for a server on the same machine |
| `FILAMENT_MAIL_CA` | PEM file of certificates to trust instead of those of the system |

The mail server must speak TLS 1.3, the only version that Blood supports. The panel never falls back to an unencrypted connection. An email that cannot be sent is reported in the terminal, without the address, and is not tried again.

### Policies

A resource can replace the rules of the built-in roles with its own policy. This one lets editors delete tasks, but only finished ones:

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

### Buttons that run your code

Mark an action with `code()`, and say what it does in a layer of `ActionCode`:

```blood
action("remind", "Send reminder").code().ask(field("words", "Message", "textarea").required())

pub layer MyCode: ActionCode needs { sql.Db, http.Client } {
    fn run(call: ActionCall) -> ActionResult fails { marrow.Error } {
        let invoice = call.records[0]
        if (invoice.values.get("status") ?? "") == "Paid" { return .refused("This invoice is already paid.") }
        // Call a mail service with call.input, save other records with call.save().
        ActionResult.done("Reminder sent.").set("reminded_on", call.at[0..10])
    }
}

provide { MyCode } { serve(move app, key, 8080)? }
```

| | |
| --- | --- |
| Before your code | The panel checks the person's rights, the version of the record and the answers from the dialog. |
| While it runs | Nobody else waits. Up to four run at once, and only one on the same record. |
| `refused()` or a failure | The dialog stays open with the reason and the answers. |
| `set()` | Saved afterwards. If someone else changed the same field meanwhile, their value stays and the message says so. |
| Twice | A double click or a resent form does not run code twice. The panel forgets this when it restarts. |
| Selections | With `bulk()`, `call.records` holds all selected records. |
| Teams | `call.query()` and `call.save()` stay in the team. `call.schema` does not. |
| Limits | The assistant cannot press buttons. Stopping the panel stops your code halfway. |

`match call.action` tells several buttons apart. The example has two: "Create invoice" and "Check health" on a project.

## The database

Records live in SQLite, with one table per resource and one column per field. New fields get their columns on the next start. The ORM is its own package, [Marrow](marrow/README.md):

```blood
app.schema.query("projects").filter("status", "Active").between("budget", "5000", "").sort("name").limit(10).get()?
```

Operations per second on SQLite, on an Apple M5 in Docker. Higher is better, and Drizzle is the fastest of its four setups for each row:

| | Eloquent | Drizzle | Marrow | Marrow with C SQLite |
| --- | ---: | ---: | ---: | ---: |
| Find by ID | 66,152 | 542,912 | 292,505 | **670,369** |
| 25 records with their parents | 7,279 | 29,537 | 39,231 | **60,246** |
| Read 1,000 records | 688 | 3,365 | 3,869 | **4,848** |
| Update one | 64,061 | **319,489** | 106,151 | 293,149 |
| Insert one | 39,586 | **219,733** | 100,209 | 187,839 |
| Insert 1,000 | 122 | **880** | 345 | 645 |
| Filtered, sorted page | 815 | **866** | 565 | **871** |
| Count with a filter | **1,937** | 1,900 | 802 | 1,764 |

The panel uses the driver of the plain Marrow column, which needs no C code. It also reads records as string maps and keeps a history of every change, so it is slower than this table. [How this was measured](bench/README.md), and how to repeat it.

## What works

- **Tables:** search, sort, filters, list tabs, groups that collapse, totals, inline editing, reordering, column types, paging, and CSV or Excel export with the columns you choose
  - Columns that link to an address, show how long ago something was, have a copy button or start hidden
  - Rows that stack into cards on phones, a default group, and your own words for an empty table
  - Deleted records in the list, for those who may restore or purge them, and export columns of their own
- **Forms:** step-by-step forms, tabs, sections, column layouts, repeaters, tags, multi-selects, markdown, a rich text editor, file and image uploads, and validation on the server
- **Choices:** groups, descriptions, icons and colors for options, options nobody can pick any more, and search with select all for checkboxes
- **Fields by page and role:** hide a field on create, edit or view, and say which roles may see it and which may change it, on every page, in exports and for the assistant
- **Limits:** dates that follow the day, such as `date_range("today", "today+30")`, and values that are unique within other fields, such as `unique(["year"])`
- **Linked records:** options that follow another field, search on the server for long lists, and a dialog to create a missing one
- **Many-to-many links:** pick several records in one field, filter by them, show them as badges or a count, and keep details on each link
- **Detail pages:** badges, icons, colors, images, copy buttons and repeated rows, in the same layout as the form, with links and the times of creation and last change
- **Actions:** custom actions that run your own code, ask for input in a dialog or a slide-over of any width, actions that open a link, row menus, action groups of your own, bulk actions on one page or on every match, replicate, and import from CSV or Excel with a preview
- **Resources:** relation tables in tabs with attach and detach, where records are made and edited in a dialog, or read only and only on the page you choose, your own message and next page after a save, trash and restore, and a policy per role and record
- **Dashboard:** stats with an icon, color and link, line, bar and doughnut charts with a filter of their own, table widgets, a filter and custom pages with a subheading and buttons
- **Accounts:** sign-in with a password and an authenticator app, password reset by email, roles in code and roles made in the panel, teams with their own records and a switcher, a users page, a profile page and a list of open sessions
- **Assistant:** answers questions about your records and proposes changes that you confirm, with your own AI key. A sentence above a list becomes its filters
- **Panel:** notifications, navigation groups, badges and child links, a sidebar that shrinks to its icons, your own logo, SVG icons and CSS, accent color (any hex, or `"blood"` for the reds of the logo) and the other colors, light and dark themes, and search across all resources, with details under each result
- **Live updates:** a change shows on every other open page that lists it, usually within half a second, and links swap the page in place. A page with unsaved input, an open menu or a selection shows a notice instead. Each session gets four live pages at a time
- **Safety:** CSRF checks, stale edit detection, and a change history with undo

Not here yet: files inside rich text, nested repeaters, and plenty more of [Filament's component catalogue](https://filamentphp.com/docs).

## Before you use it

Do not put this on the internet. It listens on your own machine only and has no HTTPS of its own. Passwords, also those in password fields of your resources, are stored as Argon2id hashes and session tokens as SHA-256, but Blood itself is pre-alpha, and its authors say not to use its cryptography in production.

## Development

`make check` runs the typecheck, lint, project rules and tests. The rules are in [`rules.sh`](rules.sh), and each one says how to fix what it finds. Some tests use fixtures copied from Filament's own conformance suite.

The earlier TypeScript version of this repo is in the git history, up to commit `7e394a1`.

## License

MIT. Filament is copyright its authors, see [LICENSE.md](LICENSE.md).
