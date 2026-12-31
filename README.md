# Archery Association of Assam website

Public website, registration for seven roles, approval by admins and district officers, member ID cards,
publishing of content, and tournament entries. A yearly fee through Razorpay is built and switched off. Members get
an email about a decision and a link when they forgot their password.

New here? Start with [Set it up from nothing](#set-it-up-from-nothing). To take over the running website, read
[Names to change](#names-to-change) and [What it costs](#what-it-costs) too.

## Commands

```bash
npm ci                            # needs Node 22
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
| `src/app` | Pages (Next.js 16, exported as plain files). `(site)` holds every page that shows the header and footer |
| `src/components/layout` | Top bar, menu, ticker, footer, page banner |
| `src/components/home` | Homepage sections |
| `src/components/shared` | Cards, ranking table, scroll animation |
| `src/components/ui` | Buttons, inputs, headings |
| `src/components/account`, `src/components/auth` | The logged-in area, and the login and registration forms |
| `src/data` | All website text and lists |
| `src/lib` | Rules and helpers that the pages and the worker share: roles, forms, fees, dates |
| `worker` | The Cloudflare Worker: login, registration, files, publishing, fees, the nightly job, and `worker.test.ts` |
| `db` | The database structure, in numbered files that are applied in order |
| `scripts` | Database changes, creating accounts, the checks, and the release |
| `public` | Photos and logo in `images`, and the security headers in `_headers` |
| `docs` | [How each route is built](docs/rendering.md) and [the yearly fee](docs/payments.md) |
| `.github/workflows` | Checks on every push, and an hourly look at the live site |

## Set it up from nothing

For a new Cloudflare and Neon account. Run everything in the folder of this repository.

### 1. What you need

- Node 22 (`node -v`) and Google Chrome, which the checks open
- Free ports 3199, 8797, 8798 and 8799 for the checks
- A Neon account, and a Cloudflare account with the Workers Paid plan and R2 switched on (see
  [What it costs](#what-it-costs))

```bash
npm ci
```

### 2. Database

1. In Neon, create a project with Postgres. The current one is in Singapore, close to India. Its first branch is the
   live database.
2. Create a second branch named `dev`, for tests.
3. Copy the two example files, and put the **pooled** connection string of the right branch in each:

   ```bash
   cp .dev.vars.example .dev.vars     # the dev branch
   cp .prod.vars.example .prod.vars   # the live branch
   ```

   **Never put the live address in `.dev.vars`.** `npm run check:content` deletes all content in that database. Keep the
   line `TEST_DATABASE=1` in `.dev.vars`, and never add it to `.prod.vars`.
4. Create the tables in both, and the test accounts in the test database:

   ```bash
   node --env-file=.dev.vars scripts/migrate.mjs
   node --env-file=.prod.vars scripts/migrate.mjs
   node --env-file=.dev.vars scripts/create-user.mjs --test-accounts
   ```

The passwords of the test accounts are now in `.accounts.dev`. Try the whole site with `npm run dev:login`, on
http://localhost:8799.

### 3. Cloudflare

```bash
npx wrangler@4.175.0 login
npx wrangler@4.175.0 r2 bucket create archery-assam-files
npx wrangler@4.175.0 secret put DATABASE_URL    # paste the pooled address of the live branch
```

If the Worker does not exist yet, the last command asks whether to create it. Say yes. The bucket must stay private:
it holds identity documents.

The website sends emails about decisions and links for a forgotten password. In the Cloudflare dashboard, open Email
Sending and add your domain; it must be on the same account. Then change the sender in the two places under
[Names to change](#names-to-change). Until then every email fails, and the Health tab lists it. `npm run dev:login`
only pretends to send.

### 4. First admin

```bash
node --env-file=.prod.vars scripts/create-user.mjs --email admin@example.com --name "Full Name" --role admin
```

The password is saved in `.accounts.prod`. Hand it over safely, and change it after the first login, in the tab My account.

### 5. Put it online

1. Change the address of the website and the sender of the emails in the places under [Names to change](#names-to-change), and
   commit. The address is your domain. Without one, set `workers_dev` to `true` in `wrangler.jsonc` and use
   `https://<worker name>.<your subdomain>.workers.dev`; the subdomain is in the Cloudflare dashboard, under Workers.
2. Run `npm run release`. It needs a clean Git state. It runs every check, changes the live database, uploads, and
   checks the live site. `npm run deploy` only builds and uploads, without any check.
3. Log in as the admin, open the Website tab and publish something. Until then `/api/content` answers `{}`. The lists
   of members and results are written after the first approval or result, and every night.

The yearly fee stays off until its three Razorpay secrets exist, and `YEARLY_FEE` set to `off` stops it again. Follow
[docs/payments.md](docs/payments.md).

## Names to change

| What | Now | Where |
|---|---|---|
| Name of the Worker | `archery-association-of-assam` | `wrangler.jsonc` |
| R2 bucket | `archery-assam-files` | `wrangler.jsonc` |
| Address of the website | `https://assamarchery.com` | `src/data/site.ts` and `scripts/check-site.mjs`; also written in this file |
| Sender of emails | `noreply@assamarchery.com` | `SENDER` in `worker/email.ts` and `send_email` in `wrangler.jsonc`. Both must be the same |
| Address for replies | the email of the association | `src/data/site.ts` |

With a domain of your own, also:

1. Connect it to the Worker in Cloudflare and turn on "Always Use HTTPS".
2. Change the address in the places above, and release.
3. If the fee is on, change the webhook address in the Razorpay dashboard.

## What it costs

Checked in December 2026. Prices change, so look at the pages of each company.

| Service | A month | Why |
|---|---|---|
| Cloudflare Workers | $5 (Workers Paid) | One login needs about 400 ms of computing, because passwords are stored with scrypt. The free plan stops at 10 ms. Do not weaken the passwords to save this. Public pages are plain files, which are free. `limits.cpu_ms` in `wrangler.jsonc` stops a request that runs too long |
| Neon Postgres | $0 (Free) | 1 GB and 100 hours of computing. The database holds only text, and sleeps when nobody is logged in. Public pages and the hourly look at the live site never wake it |
| Cloudflare R2 | $0 up to 10 GB | Photos and documents. About 6 GB for 5,000 members, estimated |
| GitHub Actions | $0 | Free for a public repository. A private one has a monthly limit of free minutes, and the hourly look at the live site uses about 720 of them |
| Razorpay | A part of each fee | Only once the yearly fee is switched on. The percentage is on Razorpay's website |
| Emails | $0 up to 3,000 a month | Cloudflare Email Sending, part of Workers Paid. Then $0.35 for each 1,000 |

The domain is not included.

### When there are more than a few thousand members

- `exportMembers` in `worker/members.ts` loads all profiles at once. Split the download into parts if it gets slow.
- The member list of the office loads 25 full photos for each page, and each one asks the database. Save small copies
  if the office uses it a lot.
- Tried with 5,000 archers in the test database on 26 December 2026: lists, filters and search take about 0.2 seconds,
  an approval 3 seconds, and the download of everyone 4 to 7 seconds. Photos were not part of this test.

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
| Admin | approve, send back for correction, reject for good and suspend anyone who registered, reset passwords, change or delete any registration and its documents, download member lists, publish content, create district logins and tournaments, enter and publish results, see all entries and the activity list |
| District officer | approve, send back for correction, suspend, download and enter members of their own district, send travel details |
| Member | see their details, registration form, tournaments, results, events and news, download their ID card and full profile, add another role or switch between roles, change their password. An approved archer can also change their own photo and playing category |

An admin or officer who is also a member finds their card and form in the tab My membership.

Only an admin can end a suspension that an admin made. An entry in a tournament stays with the district that
made it, even if the archer moves to another district later.

The first screen of an admin or officer counts the members of each role and those who wait. Each number opens
its list. Every decision asks once more.

"Send back" lets the person correct the form and send it again. "Reject" is final, and only for people who were never
approved. With the yearly fee switched on, people pay before they are approved, and a rejection returns the fee.

`/register` shows the roles, and each role has its own form, such as `/register/team-official`. The terms
shown before a form, and on `/terms`, are in `src/data/terms.ts`. The privacy policy is in `src/data/privacy.ts`.
Both say "Draft" until the association approves them: then remove that line in `src/components/shared/LegalPage.tsx`,
remove `robots` in the `page.tsx` of the four legal pages, and add `legalLinks` in `src/app/sitemap.ts`.

The form of a further role starts with the answers and files the person already gave. Each role gets its own copy
of the files, so deleting one role never takes a file from another.

The questions of each registration form are in `src/lib/registration.ts`. The form and the server both use
that list. Uploaded documents are in the private R2 bucket `archery-assam-files` under `members/`; only the
person, their district officer and admins can open them. The full Aadhaar number is never asked for.

## Login

Nine roles, listed in `src/lib/roles.ts`. The database structure is in `db/` (Neon Postgres,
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

For a later file: `attempts.started_at` is not used since file 016. Drop it only after the release with 016 is live,
because the older Worker still reads it until the upload.

The yearly fee through Razorpay is explained in [docs/payments.md](docs/payments.md). `npm run check:payments` tests it
with its own server and without keys.

Git ignores the secret files: `.dev.vars` (test `DATABASE_URL` and `TEST_DATABASE=1`), `.prod.vars`
(live `DATABASE_URL`), and `.accounts.dev` / `.accounts.prod` (passwords made by the script).

Members and district officers get a link by email from `/forgot-password`. It works once, for one hour. If that fails,
confirm who they are, open them in the Members tab and press Reset password. The same is needed after an admin corrects
someone's email: the old password then stops working, because a stranger at the wrong address may know it. An admin gets no link by email, because
one opened mailbox would give away every member's documents. For an admin, run:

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
5. As an admin, open the Health tab and press Publish everything again, so the public pages fit the database. They are
   also written every night.

When files could not be deleted, the Health tab lists "Files are left in the storage" with their names, and the log at
Cloudflare has a line that starts with `files-left`. Delete them by hand in the bucket. If it says "unknown whether
saved", first check that no row of `user_roles` or `content` uses the file.

Uploaded files are in the R2 bucket `archery-assam-files`. They have **no second copy**, and restoring the
database does not bring back a deleted file.

Proposed, not built:

- Neon's paid plan, for longer history and automatic daily snapshots.
- A second private bucket. The nightly job copies files that are missing there. File names are never used twice,
  so nothing is overwritten. When a member is deleted, their copy must be deleted too, for example after 30 days.

## Finding out about failures

Admins open the **Health** tab. It tests the database, the storage, Razorpay and the nightly job, and lists every
error in plain words with its exact reason, payments that members did not finish, and the numbers of the site. The
first screen shows how many problems are open. The texts are in `src/lib/problems.ts`. To add a kind of problem,
write its text there and call `reportProblem` where it happens.

- The same error is one line that counts. After "Mark as solved" it comes back only if it happens again.
  Solved ones are deleted after 90 days. Open ones stay, except errors from browsers, which are deleted after 30 days.
- "Publish everything again" writes all public pages from the database, as the nightly job does. Use it when a page
  still shows something old, above all the name of someone under 18.
- If the database is down, nobody can log in, so nobody sees the tab. Errors of that time wait in the storage under
  `problems/`. They are listed when an admin opens the tab, or after the next nightly job.
- Errors in the browser are reported only from the account page.
- Nobody gets a message about a new problem.
- Everything is also in the Cloudflare dashboard: Workers, `archery-association-of-assam`, Logs.

`.github/workflows/live-site.yml` opens the home page, `/login` and the published lists of the live site every hour.
GitHub sends an email when it fails. It runs only from `main`. It notices a site that is down, not a single failed
request or a database that is down. GitHub stops hourly runs of a public repository after 60 days without a commit;
start them again under Actions.

## Put it online (Cloudflare)

Live site: https://assamarchery.com

```bash
npm run release  # tests, live database changes, upload, and a check of the live site
```

It also runs the checks with accounts, which delete all content in the test database. Nothing else may use the ports
8797 to 8799 meanwhile.

Every night at 2:00 in India the website writes its public lists again. This repairs anything that could not be
published during the day, and adds people who turned 18.

To see the full design with sample content, run `npm run dev` on your own computer.

Login needs the Workers Paid plan and the `DATABASE_URL` secret. For a domain of your own, see
[Names to change](#names-to-change).
