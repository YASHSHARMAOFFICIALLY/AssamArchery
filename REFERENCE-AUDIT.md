# Indian Archery audit, 22 Dec 2026

Source: https://www.indianarchery.org/
Viewport checked: 1920x959 desktop. No login, no form submit.
Limitation: browser tool has no DevTools, DOM inspector, view-source, or JS in page. Colors sampled from screenshots, sizes measured from screenshots, font family inferred. Confirm font-family and breakpoints in real DevTools before building.

## Header
- Top bar 54px, navy #0F1F3D, yellow title, Login white button, Register red #DA281A.
- Nav white 50px, logo 80px overlapping bars, links 16-17px weight 600 navy, hover red.
- Nav: About Us, Organization, Achievements, Calendar, Events, Rules, Government Compliance, Registered Archers.
- Ticker 38px, yellow #FCF30A, black 14px marquee, New in red.

## Homepage sections
Hero carousel 600px, Latest News 4 cards, Upcoming Events, Important Documents plus Quick Links, Photo Gallery, Awards 4 cards, National Rankings filters plus table, Sponsors, Footer navy.

## Login
Standalone photo background, white card left, width 400px, radius 10px, padding 32px, logo 72px, Email/Username, Password with eye, Forgot password, red Log in button 44px, Register link. No role selector, OTP, social, captcha visible. Role comes from account server side.

## Roles
Register role selection has 6 cards: Archer, Coach, Team Official, Technical Official, Archery Fan, Escort/Attendant.
Archer registration is 5 steps, terms modal first, fields include name, father name, DOB, marital status, Aadhaar, uploads.
Inferred behind login: State Association validator, Admin, dashboards, affiliation card, tournament entry, payments.

## Design tokens
Sampled: navy #0F1F3D, ticker #FCF30A, red #DA281A, lavender #EDF0FF, white #FFFFFF.
Measured: content inset 100px at 1920, section padding 60-80px, cards radius 12-16px gap 24px, inputs 42-44px radius 8px, table row 72px, hero H1 40px, section H2 32px navy with red accent, card title 16px, body 14-15px, meta 13px, nav 16-17px.
Font inferred: Poppins headings/nav, Inter or Poppins body, Hind for Devanagari. Verify in DevTools.

CSS variables reconstruction:
:root{
 --navy-900:#0f1f3d; --navy-800:#12264a; --red-600:#da281a; --red-500:#e35e53;
 --yellow-400:#fcf30a; --yellow-title:#ffd400; --lavender-100:#edf0ff;
 --ink:#1f2937; --muted:#6b7280; --border:#e5e7eb; --card-gray:#f4f4f5; --white:#fff;
 --font-sans:'Poppins','Hind',system-ui,sans-serif;
 --container-inset:100px; --section-py:72px; --card-radius:14px; --input-radius:8px;
 --btn-radius:8px; --shadow-card:0 2px 10px rgba(15,31,61,.07);
}

## Tech clues
Vite hashed assets, SPA routes /login /role-selection /register/archer /registered-archers /calendar, Mongo ObjectId-like image alt, toast pattern, server pagination 1332 pages, 12 per page.
Inferred: React Vite frontend, Node Express Mongo backend, custom CMS. Not WordPress.

## Assam replica modules
Public site, CMS news/ticker/documents/gallery/events/results/records/rankings, registered archers directory search filter pagination, role registration 5 steps, document upload, association validation, admin, tournament entry, payment if in scope.

## Questions before contract
Exact roles 4-5 or all 6 plus admin/association, payment needed, Aadhaar upload allowed, data migration, hosting, Assamese language, content who provides, approval workflow, deadline, maintenance.
