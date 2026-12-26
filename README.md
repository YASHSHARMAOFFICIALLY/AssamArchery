# Archery Association of Assam website

Public website, registration for six roles, approval by admins and district officers, member ID cards,
publishing of content, and tournament entries. Emails are not built: they need a domain.

## Commands

```bash
npm install
npm run dev                       # http://localhost:3000, with sample content
npm run lint
npm run build && npm run check    # production: real content only
npm run build:preview && npm run check -- --samples
```

`npm run check` opens every page in Chrome and tests menus, filters, accessibility and speed.
It also fails if a private phone number or sample text reaches the production site.

## Folders

| Folder | Contents |
|---|---|
| `src/app` | Pages. `(site)` holds every page that shows the header and footer |
| `src/components/layout` | Top bar, menu, ticker, footer, page banner |
| `src/components/home` | Homepage sections |
| `src/components/shared` | Cards, ranking table, scroll animation |
| `src/components/ui` | Buttons, inputs, headings |
| `src/data` | All website text and lists |
| `public/images` | Photos and logo |
| `public/files` | PDFs |

## Change colors

Edit the variables at the top of `src/app/globals.css`. Do not write color codes in components.
The logo and the background pattern are images with their own colors.

## Replace photos

Save the new photo over the old one with the same name. No code change is needed.

| Folder in `public/images` | Files | Suggested size |
|---|---|---|
| `logo` | `logo.png` (also replace `src/app/icon.png`, the browser tab icon) | square, transparent |
| `hero` | `hero-1.jpg` to `hero-3.jpg`, `login-bg.jpg` | 1920 x 900 |
| `news` | `news-1.jpg` to `news-4.jpg` | 820 x 462 |
| `hero` | `page-banner.jpg`, behind every page title | 1920 x 640 |
| `roles` | one `.svg` icon for each role | square |
| `events` | `event-1.jpg` to `event-4.jpg` | 830 x 500 |
| `gallery` | `gallery-1.jpg` to `gallery-8.jpg` | 800 x 600 |
| `awards` | `award-1.jpg` to `award-4.jpg` | 820 x 820 |
| `sponsors` | `sponsor-1.jpg` to `sponsor-6.jpg` | 240 x 180 |

Photos are served exactly as saved, so compress them first (under about 300 KB each).

## Add real content

Log in as an admin, open the Website tab, choose what to publish and press Publish. It is on the website
within a minute, and no deploy is needed. The kinds and their fields are listed in `src/lib/content.ts`.

A homepage section stays hidden until something is published for it. Office bearers, the committee, the office
address and the social links are changed in the same place. `src/data` holds only what is shown while the
published content loads.

Tournament results are entered in the Tournaments tab, under Entries, from the first day of the tournament. They
stay private until an admin presses Show on website, and then appear on the Results page. Names of people under
18 are never published.

## Who can do what

| Person | Can do |
|---|---|
| Admin | approve, reject and suspend anyone who registered, reset passwords, change or delete any registration and its documents, download member lists, publish content, create district logins and tournaments, enter and publish results, see all entries and the activity list |
| District officer | approve, suspend, download and enter members of their own district, send travel details |
| Member | see their details, registration form, tournaments, results, events and news, download their ID card and full profile, add another role or switch between roles, change their password. An approved archer can also change their own photo and playing category |

An admin or officer who is also a member finds their card and form in the tab My membership.

Only an admin can end a suspension that an admin made. An entry in a tournament stays with the district that
made it, even if the archer moves to another district later.

The first screen of an admin or officer counts the members of each role and those who wait. Each number opens
its list. Approving, rejecting and suspending always ask once more.

`/register` shows the roles, and each role has its own form, such as `/register/team-official`. The terms
shown before a form, and on `/terms`, are in `src/data/terms.ts`. The privacy policy is in `src/data/privacy.ts`.
Both say "Draft" until the association approves them: then remove that line in `src/components/shared/LegalPage.tsx`.

The form of a further role starts with the answers and files the person already gave. Each role gets its own copy
of the files, so deleting one role never takes a file from another.

The questions of each registration form are in `src/lib/registration.ts`. The form and the server both use
that list. Uploaded documents are in the private R2 bucket `archery-assam-files` under `members/`; only the
person, their district officer and admins can open them. The full Aadhaar number is never asked for.

## Login

Eight roles, listed in `src/lib/roles.ts`. The database structure is in `db/` (Neon Postgres,
Singapore). The `dev` branch holds test accounts; the main branch is the live database.

```bash
npm run dev:login     # site with login on http://localhost:8799, using the test database
# in a second terminal:
npm run check:login
npm run check:members
npm run check:content       # deletes all content in the test database first
npm run check:tournaments
npm test                    # quick tests that need no server
```

Run these one at a time: they share the test database, and many browser tabs at once cause timeouts.

To change the database, add a numbered file to `db/`, then apply it to the test database and, before a
deploy, to the live one:

```bash
node --env-file=.dev.vars scripts/migrate.mjs
node --env-file=.prod.vars scripts/migrate.mjs
```

The yearly fee through Razorpay is explained in [docs/payments.md](docs/payments.md). `npm run check:payments` tests it
with its own server and without keys.

Git ignores the secret files: `.dev.vars` (test `DATABASE_URL` and `TEST_DATABASE=1`), `.prod.vars`
(live `DATABASE_URL`), and `.accounts.dev` / `.accounts.prod` (passwords made by the script).

When someone emails the office about a forgotten password, confirm who they are, then open them
in the Members tab and press Reset password. For an admin, run:

```bash
node --env-file=.prod.vars scripts/create-user.mjs --email person@example.com --reset-password
```

The top of `scripts/create-user.mjs` shows how to add an account.

The logged-in area loads its data through TanStack Query (`src/components/account/queries.ts`). After a change,
call `useRefresh` so every open list shows it. Public pages do not use it: they read one shared file.

## Checks on GitHub

`.github/workflows/checks.yml` runs types, lint, unit tests and the build on every push. It has no passwords, so
the checks with accounts run only on your own computer and in `npm run release`.

## Backups

The database is Neon project `archery-assam`. On the current free plan Neon keeps **6 hours** of history and one
manual snapshot. There was no snapshot on 26 December 2026. A mistake found the next day cannot be undone.

Take a snapshot before every release: Neon Console, the live branch, Backup & Restore, Create snapshot. The free
plan holds one, so delete the older one first.

To go back to an earlier time:

1. Open the Neon Console, choose the live branch, then Backup & Restore.
2. Choose a time in the last 6 hours, or the snapshot. Press Preview data and look at `users` and `user_roles`.
3. Press Restore. This replaces **everything** in that branch, so later registrations are lost. Neon keeps the
   state from before as a branch named `..._old_...`.
4. The address of the database stays the same, so nothing must be deployed. Log in and check a member.
5. Save any member or content once as an admin, so the public lists are written again. They are also written
   every night.

Uploaded files are in the R2 bucket `archery-assam-files`. They have **no second copy**, and restoring the
database does not bring back a deleted file.

Proposed, not built:

- Neon's paid plan, for longer history and automatic daily snapshots.
- A second private bucket. The nightly job copies files that are missing there. File names are never used twice,
  so nothing is overwritten. When a member is deleted, their copy must be deleted too, for example after 30 days.

## Finding out about failures

Errors are in the Cloudflare dashboard: Workers, `archery-association-of-assam`, Logs. Nobody is told about them.

`.github/workflows/live-site.yml` opens the home page, `/login` and the published lists of the live site every hour.
GitHub sends an email when it fails. It runs only from `main`. It notices a site that is down, not a single failed
request or a database that is down. GitHub stops hourly runs of a public repository after 60 days without a commit;
start them again under Actions.

## Put it online (Cloudflare)

Live site: https://archery-association-of-assam.storage-site.workers.dev

```bash
npm run release  # tests, live database changes, upload, and a check of the live site
```

It also runs the checks with accounts, which delete all content in the test database. Nothing else may use
port 8799 meanwhile.

Every night at 2:00 in India the website writes its public lists again. This repairs anything that could not be
published during the day, and adds people who turned 18.

To see the full design with sample content, run `npm run dev` on your own computer.

Login needs the Workers Paid plan and the `DATABASE_URL` secret (`npx wrangler secret put DATABASE_URL`).

When the real domain is connected: turn on "Always Use HTTPS" in Cloudflare, change `url` in `src/data/site.ts` and remove the
`X-Robots-Tag` line in `public/_headers`, which hides the temporary address from Google.
