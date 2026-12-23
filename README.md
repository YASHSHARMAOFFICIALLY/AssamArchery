# Archery Association of Assam website

Phase 1: landing page and design system. No login, database or backend yet.

## Commands

```bash
npm install
npm run dev     # http://localhost:3000
npm run lint
npm run build
npm start       # serve the build
npm run check   # after a build: tests every page in Chrome (menus, filters, accessibility, speed)
```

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

## Replace text

Look for `CLIENT CONTENT` in `src/data`. Everything marked "Sample" is a placeholder.
