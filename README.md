# Archery Association of Assam website

Phase 1: landing page and design system. Phase 2 has started: login, registration and
admin approval are built. Dashboards and emails are not.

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
| `events` | `event-1.jpg` to `event-4.jpg` | 830 x 500 |
| `gallery` | `gallery-1.jpg` to `gallery-8.jpg` | 800 x 600 |
| `awards` | `award-1.jpg` to `award-4.jpg` | 820 x 820 |
| `sponsors` | `sponsor-1.jpg` to `sponsor-6.jpg` | 240 x 180 |

Photos are served exactly as saved, so compress them first (under about 300 KB each).

## Add real content

Each file in `src/data` has a sample list and a real list marked `CLIENT CONTENT`. Add to the real list.
A homepage section stays hidden until its real list has something in it.

## Login

Eight roles, listed in `src/lib/roles.ts`. The database structure is in `db/001-login.sql` (Neon Postgres,
Singapore). The `dev` branch holds test accounts; the main branch is the live database.

```bash
npm run dev:login     # site with login on http://localhost:8799, using the test database
npm run check:login   # in a second terminal: tests every role
npm test              # quick tests of the login code
```

Git ignores the secret files: `.dev.vars` (test `DATABASE_URL` and `TEST_DATABASE=1`), `.prod.vars`
(live `DATABASE_URL`), and `.accounts.dev` / `.accounts.prod` (passwords made by the script).

When someone emails the office about a forgotten password, confirm who they are, then run:

```bash
node --env-file=.prod.vars scripts/create-user.mjs --email person@example.com --reset-password
```

The top of `scripts/create-user.mjs` shows how to add an account.

## Put it online (Cloudflare)

Live site: https://archery-association-of-assam.storage-site.workers.dev

```bash
npm run deploy   # builds with real content only, then uploads
```

To see the full design with sample content, run `npm run dev` on your own computer.

Login needs the Workers Paid plan and the `DATABASE_URL` secret (`npx wrangler secret put DATABASE_URL`).

When the real domain is connected: turn on "Always Use HTTPS" in Cloudflare, change `url` in `src/data/site.ts` and remove the
`X-Robots-Tag` line in `public/_headers`, which hides the temporary address from Google.
