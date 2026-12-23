# How each route is built

| Route | Built | Why |
|---|---|---|
| `/` | Ahead of time (static) | Same for every visitor |
| `/about`, `/calendar`, `/rankings`, `/registered-archers`, `/gallery`, `/documents` | Ahead of time (static) | Placeholder pages |
| `/[slug]` | Ahead of time, from `comingSoonPages` in `src/data/navigation.ts` | Placeholder pages; other addresses return 404 |
| `/login`, `/register` | Ahead of time (static) | Visual only in Phase 1 |

Add a row here for every new route.
