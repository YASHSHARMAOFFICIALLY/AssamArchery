# How each route is built

Every page is built ahead of time (static). Only `/api/*`, `/account`, `/login` and `/register` run code
(`worker/index.ts`).

Published content is not in the built pages. The browser loads it from `/api/content`, one file in R2 that
the worker rewrites each time an admin saves something. Visitors never cause a database query. Until it
arrives, and where nothing is published, pages show what is in `src/data`.

To save time, the HTML of the public pages asks for `/api/content` at once (`NewsTicker.tsx`), and the home page also
asks for the first photo of the slideshow (`page.tsx`). Both would otherwise wait until all code has run.

| Route | Content comes from |
|---|---|
| `/` | published content, `src/data` until then |
| `/about` | `site.ts` |
| `/contact` | the published office contact, `site.ts` until then |
| `/office-bearers`, `/executive-committee` | `committee.ts` |
| `/news`, `/events`, `/calendar`, `/gallery`, `/achievements`, `/rankings`, `/documents` | published content |
| `/article?id=...` | the full text of one published news item, event or achievement |
| `/[slug]` | pages listed in `publishedPages`; "No Data Found" until something is published; other addresses return 404 |
| `/registered-archers`, `/coaches`, `/technical-officials` | `/api/public-members`, a file in R2 rewritten after each approval. People under 18 are left out |
| `/login` | static page; the worker only moves `http` visitors to `https`. The form calls `/api/login` |
| `/forgot-password` | static page; the form calls `/api/forgot-password`, which emails a link |
| `/reset-password` | static page, opened from that email; the form calls `/api/reset-password` |
| `/register` | static page, moved to `https` like `/login`; the form calls `/api/register` |
| `/account` | static page; the worker sends signed-out visitors to `/login`. Data is loaded in the browser |
| `/privacy-policy`, `/terms`, `/fees`, `/refund-policy` | `privacy.ts`, `terms.ts` and `fees.ts` in `src/data` |
| `/sitemap.xml`, `/robots.txt` | written during the build from `navigation.ts` and `site.ts` |

Inside `/account` everything is one page with tabs. TanStack Query keeps what was loaded, so going back to a tab
shows it at once. The ID card and the full profile open in a window and are printed or saved as a PDF by the
browser. They have no address of their own.

Add a row here for every new route.
