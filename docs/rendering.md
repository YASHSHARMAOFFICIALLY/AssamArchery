# How each route is built

Every page is built ahead of time (static). Only `/api/*`, `/account` and `/login` run code
(`worker/index.ts`).

| Route | Content comes from |
|---|---|
| `/` | all files in `src/data` |
| `/about` | `site.ts` |
| `/office-bearers`, `/executive-committee` | `committee.ts` |
| `/news`, `/events`, `/calendar`, `/gallery`, `/achievements`, `/rankings`, `/documents` | the matching file in `src/data` |
| `/registered-archers` | placeholder until Phase 2 |
| `/[slug]` | placeholder pages listed in `comingSoonPages`; other addresses return 404 |
| `/login` | static page; the worker only moves `http` visitors to `https`. The form calls `/api/login` |
| `/forgot-password` | static page with the office email |
| `/account` | blank static page; the worker sends signed-out visitors to `/login` |
| `/register` | visual only, forms not built yet |

Add a row here for every new route.
