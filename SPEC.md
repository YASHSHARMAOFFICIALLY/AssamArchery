> **Finished history.** This was the order for the first landing page. The site has changed since. For how it works
> now, read `README.md` and `docs/rendering.md`; for open work, `docs/build-plan.md`.

# Assam Archery - Claude build spec, Phase 1 landing page

How to use: save/copy this file into your new archery-website folder as SPEC.md, then tell Claude: "Read SPEC.md and build it. Do not ask questions."
Everything below the line is the exact combined spec from chat, ready to give Claude.

---

Build a production-ready Assam Archery Association website landing page.

IMPORTANT
- This is Phase 1 only: landing page and design system.
- Do not build login, registration, dashboard, database, or backend yet.
- Keep the structure ready for login, roles, registration, admin CMS, rankings, events, and documents later.
- The client will provide real photos in the evening. Use clean placeholder image areas for now, with easy image paths to replace later.
- Design reference: https://www.indianarchery.org/
- Match the same layout feeling, colors, font sizes, spacing, header, ticker, cards, ranking table, and footer style.
- Do not copy their text, logo, photos, or data. Use Assam Archery placeholder content.
- Talk in English. Keep code clean, scalable, and easy to maintain.

TECH STACK
- Next.js latest, App Router, TypeScript
- Tailwind CSS
- shadcn/ui style components, only if simple
- Lucide icons
- Framer Motion for smooth animations
- next/font for fonts
- No backend in Phase 1
- No database in Phase 1
- Prepare for Cloudflare hosting later, so avoid Node-only features in UI code

INSTALL AND SETUP
- Initialize Next.js in the current folder if not already done.
- Use TypeScript, Tailwind, App Router, src folder, import alias @/*.
- Install lucide-react and framer-motion.
- Create .env.example with empty future variables:
  NEXT_PUBLIC_SITE_URL=
  DATABASE_URL=
  R2_BUCKET=
  RESEND_API_KEY=
- Add README.md with run commands, folder explanation, color change guide, photo replacement guide.

DESIGN SYSTEM, MOST IMPORTANT
All colors must be controlled from one place only: src/app/globals.css
Use CSS variables. One color change in globals.css must change the full website.
Tailwind must use these CSS variables, not hard-coded hex colors in components.
No component should contain random hex colors. Use tokens like bg-navy, bg-brand-red, bg-ticker, text-ink, text-muted, border-line, bg-card.

Use these tokens in globals.css:
:root {
  --navy-900: #0f1f3d;
  --navy-800: #12264a;
  --brand-red: #da281a;
  --brand-red-soft: #e35e53;
  --ticker-yellow: #fcf30a;
  --title-yellow: #ffd400;
  --lavender: #edf0ff;
  --ink: #1f2937;
  --muted: #6b7280;
  --line: #e5e7eb;
  --card-gray: #f4f4f5;
  --white: #ffffff;
  --success: #16a34a;
  --link-blue: #2563eb;
  --container-inset: 100px;
  --section-y: 72px;
  --card-radius: 14px;
  --input-radius: 8px;
  --button-radius: 8px;
  --shadow-card: 0 2px 10px rgba(15, 31, 61, 0.07);
  --shadow-dropdown: 0 10px 30px rgba(15, 31, 61, 0.14);
}

Map these variables in Tailwind config or Tailwind CSS theme, based on the Tailwind version installed.
Create reusable classes or components for section heading, buttons, cards, inputs, table, ticker, and container.

FONTS
- Headings and navigation: Poppins
- Body: Inter
- Hindi/Assamese fallback: Hind
- Use next/font/google.
- Font sizes:
  Hero H1 40px bold desktop, 30px mobile
  Section H2 32px bold navy, centered, red underline accent
  Card title 16px semibold navy
  Body 14-15px
  Small text 13px gray
  Nav 16px semibold
  Table header 13-14px uppercase bold

FOLDER STRUCTURE
Use this scalable structure:

src/
  app/
    layout.tsx
    page.tsx
    globals.css
    about/page.tsx
    calendar/page.tsx
    rankings/page.tsx
    registered-archers/page.tsx
    gallery/page.tsx
    documents/page.tsx
    login/page.tsx
    register/page.tsx
  components/
    layout/
      TopBar.tsx
      Navbar.tsx
      NewsTicker.tsx
      Footer.tsx
      PageBanner.tsx
    home/
      HeroCarousel.tsx
      LatestNews.tsx
      UpcomingEvents.tsx
      DocumentsAndQuickLinks.tsx
      PhotoGallery.tsx
      Awards.tsx
      NationalRankings.tsx
      Sponsors.tsx
    ui/
      Button.tsx
      Card.tsx
      SectionHeading.tsx
      Container.tsx
      Badge.tsx
      Input.tsx
      Select.tsx
    shared/
      NewsCard.tsx
      EventCard.tsx
      RankingTable.tsx
      ArcherCard.tsx
  data/
    site.ts
    navigation.ts
    news.ts
    events.ts
    documents.ts
    rankings.ts
    gallery.ts
    awards.ts
    sponsors.ts
  lib/
    utils.ts
    constants.ts
    types.ts
  public/
    images/
      hero/
      news/
      gallery/
      awards/
      logo/

For Phase 1, inner pages can be simple placeholder pages with PageBanner and coming soon content, so navigation does not break.
Login and Register pages should be visual placeholders only, matching the reference login design, no real auth yet.

HEADER
Build 3 stacked bars, sticky on scroll:
1. Top navy bar, height 54px, title center in yellow:
   Assam Archery Association
   Right side Login white button and Register red button.
2. White navbar, height 50px, circular logo placeholder left, overlapping top bar and navbar.
   Nav items: About Us, Organization, Achievements, Calendar, Events, Rules, Government Compliance, Registered Archers.
   Dropdowns:
   About Us: About Us, History
   Organization: Office Bearers, Executive Committee, State Associations, Coaches, Technical Officials
   Events: Results, Records
   Hover color red. Mobile hamburger menu.
3. Yellow news ticker, height 38px, scrolling right to left, black text, red New label, items separated by dots.
   Ticker must be smooth, pause on hover, duplicate content for seamless loop.

HOMEPAGE SECTIONS IN ORDER
1. Header and ticker
2. Hero carousel, full width, height about 600px desktop, dark gradient bottom, headline left, caption, prev/next circular buttons, dots, auto slide, smooth fade/slide animation.
   Use placeholder gradient/image blocks until client photos arrive.
3. Latest News and Updates, 4 cards, image top, date, title, excerpt, Read More red link.
4. Upcoming Events, event cards with date badge, title, location, category chip.
5. Two columns: Important Documents list with PDF icon and download icon, Quick Links panel with arrows.
6. Photo Gallery grid, rounded images, hover zoom.
7. Awards cards, 4 columns, image top, navy footer strip with award name.
8. Assam Rankings, filter pills for Category, Division, Gender, ranking table with rank chip, movement arrow, archer name, district/association, points, expand plus icon.
9. Sponsors strip, logo placeholders.
10. Footer navy, 4 columns: logo and about, Quick Links, Media and Press, Contact Info. Bottom copyright and social icons.

SMOOTH DESIGN RULES
- Smooth scroll.
- Framer Motion fade-up on section entry.
- Card hover lift and shadow.
- Image hover zoom.
- Button hover transition.
- Dropdown smooth open.
- No heavy custom cursor. Use normal pointer on clickable items. Government website must stay accessible.
- Respect prefers-reduced-motion.
- Mobile responsive: 1200px, 992px, 768px, 480px breakpoints.
- Ranking table horizontal scroll on mobile.
- Login card centered on mobile.

DATA RULES
- All dummy content must live in src/data files, not hard-coded inside components.
- Components receive data from data files.
- Types in src/lib/types.ts.
- Image paths must be simple, like /images/hero/hero-1.jpg, so client photos can replace placeholders easily.
- Add comments in data files where client content will replace dummy content.

QUALITY CHECKS
- Run lint and build.
- Fix all TypeScript errors.
- Check mobile layout.
- Check no hard-coded hex colors outside globals.css, except image placeholders if needed.
- Check one color token change updates header, buttons, headings, ticker, cards, table, and footer.
- Final reply must list files created, commands to run, where to change colors, where to replace photos, and what is pending for Phase 2.

Start building now. Do not ask questions. Make sensible placeholder choices.

---

