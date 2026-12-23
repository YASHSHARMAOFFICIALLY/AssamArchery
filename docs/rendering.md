# How each route is built

Every route is built ahead of time (static), because it is the same for every visitor.

| Route | Content comes from |
|---|---|
| `/` | all files in `src/data` |
| `/about` | `site.ts` |
| `/office-bearers`, `/executive-committee` | `committee.ts` |
| `/news`, `/events`, `/calendar`, `/gallery`, `/achievements`, `/rankings`, `/documents` | the matching file in `src/data` |
| `/registered-archers` | placeholder until Phase 2 |
| `/[slug]` | placeholder pages listed in `comingSoonPages`; other addresses return 404 |
| `/login`, `/register` | visual only in Phase 1 |

Add a row here for every new route.
