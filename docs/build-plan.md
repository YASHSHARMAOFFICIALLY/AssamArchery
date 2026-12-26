# Build plan: everything left before public production

Written 26 December 2026, on branch `member-area` at commit `454bf8f`. Tick a box only after seeing it work in
the running site.

This repository is public. Never write passwords, phone numbers, Aadhaar numbers or member details in it.

| Part | What | Who |
|---|---|---|
| A | Match the member area of indianarchery.org | Night session, start here |
| B | Left over from the start of the project | Night session |
| C | Waiting for the association | Client, through Yash |
| D | Decisions | Yash |
| E | Go live | Yash, with a session |

## Rules for the night session

Yash asked for a session that builds this overnight. That covers parts A and B only.

- Work on `member-area`. Make one local commit for each numbered step.
- Do not push, merge, run `npm run release` or `npm run deploy`, or use `.prod.vars`. Those need Yash's OK.
- Use the test database only (`.dev.vars`). `npm run check:content` deletes all content in it, which is expected.
- Do not build anything from part C. If a step turns out to need an answer, skip it and note it at the end.
- Do not log in to indianarchery.org. What is needed from it is written below.
- Use the `yash-frontend` skill and the other design skills named in Yash's `CLAUDE.md` before frontend work.
- Read `README.md` and `docs/rendering.md` first. `SPEC.md` covers only Phase 1 and uses an old name.
- Colours go in `src/app/globals.css`, never in components. Keep files small and code easy to read.

## Already built, do not build again

- [x] Live since 24 December: public pages, registration for six roles, approval by admins and district officers,
      content publishing, tournaments, entries, travel, results, downloads of member lists, activity list
- [x] On `member-area`, not live: member overview, tournaments, details, settings, and the review fixes
- [x] Photos are shrunk to 1600 pixels in the browser, checked on the server and kept in private storage
- [x] Results hide the names of people under 18, and of people who wait for approval (this last part is not live)

---

## Part A. Match the member area of indianarchery.org

Seen on 26 December with a Team Official account at `/archer-details`, on a wide screen. Fonts are the ones we
already have: Inter, Poppins and Big Shoulders. Their red, navy and grey are already in `globals.css`.

### A1. Top of the page

- [x] "Welcome" in Inter 17/25 `--primary`, then the full name in Inter semibold 20/28 `--brand-red`
- [x] On the right, two dropdowns, 15px text, 38px high, thin border, about 15px apart
  - [x] "Select New Role" lists only the roles the person does not have, and opens that role's form
  - [x] The second lists the person's own roles, and switches the whole page to the chosen one
- [x] On a phone the two dropdowns sit side by side under the name
- [x] The photo banner (`MemberBanner.tsx`) goes away. Delete it if nothing else uses it

### A2. Tabs

- [x] First two tabs: "Personal Details" and "Registration Form - {role}"
- [x] Keep our Tournaments, Overview (news and events) and Settings after them. The India site has no such tabs,
      but members need them. Personal Details opens first
- [x] Tab text: Big Shoulders 18/22, 1px letter spacing, padding 12px 16px. Chosen: red text with a blue line
      under it. Others: `--primary`
- [x] On a phone the tabs scroll sideways

### A3. Personal Details tab

- [x] Wide screen: boxes on the left (about two thirds), ID card on the right (about one third)
- [x] Phone: boxes first, then the card
- [x] Box: white, 1px `--line` border, radius 10px, padding 15px, shadow `0 2px 6px rgb(0 0 0 / 0.1)`
- [x] Box title: strip with `--primary` at 10% behind it, radius 7px, padding 7px 10px, target icon 18px,
      Inter medium 14/18 `--primary`
- [x] Rows: label Inter medium 13/17 black, at least 140px wide. Value 13/17 grey
- [x] Boxes: Details, Educational Qualification, Professional Qualification, Uploaded Documents. Other roles show
      their own answers, such as coach, performance, awards and employment. Leave out empty boxes
- [x] Check that the grey of the values passes the contrast check. If not, use `--body-text`

### A4. ID card

Now one navy design in `MemberCard.tsx`, on its own page.

- [x] Header: logo, association name, address and email, with a thin line under it
- [x] Coloured strip: "ID Card - {role}"
- [x] Rows: member ID, name, date of birth, role details, district association
- [x] Photo, and the signature under it, on the right
- [x] Add nationality only if the form asks for it. It does not today, so do not print "Indian" by default
- [x] Email, mobile and home address: the India site prints them. Leave them off until decision D3
- [x] "Valid upto": leave it off until C2 is answered
- [x] For an escort: the archer's member ID. Show the archer's name only after the escort is approved, so nobody
      can look up names by guessing numbers
- [x] Colour of strip and 2px border for each role. Add these as variables in `globals.css`:

| Role | Strip | Border |
|---|---|---|
| Archer | `#7617cf` | `#7617cf` |
| Coach | `#18964b` | `#18964b` |
| Technical Official | `#ff0000` | `#dbdbdb` |
| Team Official | `#fcf935`, black text | `#fcf935` |
| Escort / Attendant | orange, use `--orange` | the same orange |
| Fan | not on the India site, use `--primary` | `--primary` |

- [x] White text on the strip must pass the contrast check. Darken the strip where it does not

### A5. Second side of the card: disclaimers

Write these eight points in plain words, with the name Archery Association of Assam. Put them in `src/data`.
The association has to confirm the wording (C6).

- [x] Who issues the card, and to whom
- [x] It only proves identity at official archery events. Misuse can lead to disciplinary action
- [x] It cannot be given to another person
- [x] A change in the profile needs a new card. Say nothing about price until C1 is answered
- [x] Report a lost or stolen card to the association at once
- [x] Carry the latest card, printed in colour, at events, and show it when an official asks
- [x] Using someone else's card can lead to disciplinary action, and the card can be taken away
- [x] The association may change these terms

### A6. Downloads

- [x] Above the card: a red line of text and two outline buttons, "Download ID Card" and "Download Full Profile"
- [x] Each opens a preview window with a title, a close button and a Download button
- [x] The card prints as two pages, front and disclaimers. The profile prints as one form
- [x] Use the browser's print to PDF, as now. The India site makes a 4.8 MB picture with a blurry photo; print is
      sharper, smaller and needs no library
- [x] Printed pages hide the menu, buttons and footer, and keep the colours

### A7. Registration Form tab

- [x] Member ID on top, then boxes for each part of the form, with the photo on the right of the first box
- [x] Documents: show the type and the last 4 characters. Never the full Aadhaar number and never a file address
- [x] Self Declaration box: the details are true, and false details can end the membership. Then the signature,
      the name, and "Approved by" with the association or district that approved it
- [x] The record of a role does not keep who approved it, so show the association's name
- [x] Do not copy their sentence about payment. Fees are not decided

### A8. Changing details

- [x] Archers get "Edit Photo & Category". It saves at once, like the India site
- [x] Record each change in the activity list, so admins can see it
- [x] The server checks that the person changes only their own record, and applies the same file rules
- [x] Entries that exist keep the old category. File `008-entry-details.sql` already does this; test it
- [x] Delete the old photo from storage after the new one is saved

### A9. Adding a role

- [x] The form opens filled in with what is already known: date of birth, gender, phone, district, father's name,
      education. Today only the name is loaded (`RegisterForm.tsx`)
- [x] The person can reuse the photo, signature and identity document, or upload new ones
- [x] Give the new role its own copy of a reused file. Deleting one role must not break the other
- [x] Clear messages for someone who is waiting for approval or was rejected, with "Register again"

### A10. Association and district screens

The India site's association account could not be opened: its login had expired. This comes from the site's
public code, so the look is not confirmed.

- [x] First screen: one tile per role with the total and the number of new requests, and a Tournament tile.
      A tile opens the list for that role
- [x] Lists as tabs: Latest, Affiliated, Rejected, Pending. Leave out "Renewal Pending" until C2 is answered
- [x] Filters for gender and category next to the search, and a Clear button
- [x] Rows show photo, name, date of birth, category, member ID and district
- [x] Ask "Are you sure?" before approving, and ask for a reason before rejecting
- [x] District officers still see only their own district

### A11. Registered archers page

- [x] Cards as well as the table, with a switch between them. Cards show category, gender, name, member ID and
      association
- [x] Remember the choice while the person stays on the page. People under 18 stay hidden

### A12. Terms before registration

- [x] Compare `src/data/terms.ts` with these topics and add what is missing, in our own words: who may register,
      one registration per person, documents to have ready, who approves, use of the website, limits of liability,
      changes to the terms, and the law that applies
- [x] Leave out yearly fee, renewal, payment by card, and moving between states until C1, C2 and C6 are answered

### Check part A

- [x] `npx tsc --noEmit`, `npm run lint`, `npm test`
- [x] `npm run build && npm run check`
- [x] With `npm run dev:login` running, one at a time: `check:login`, `check:members`, `check:content`,
      `check:tournaments`
- [ ] New checks: a member cannot change someone else's photo, a deleted role leaves the other role's files,
      and the escort's card does not show a name before approval. Each must fail when its rule is removed
- [x] Look at every screen at 390px and 1280px, for all six roles, with keyboard only once
- [x] Save both PDFs and open them
- [x] Put screenshots outside the repository, using test accounts only, and give Yash the full paths

---

## Part B. Left over from the start of the project

- [x] **B1. Privacy policy and terms pages.** None exist. Say what is collected, why, who sees it, how long it is
      kept, how to have it deleted, and that data is stored in Singapore. Link both in the footer. Mark them as a
      draft for the association to approve
- [x] **B2. Sharing and Google.** Check page titles, descriptions and the preview picture. Add `sitemap.xml` and
      `robots.txt`. They must use `url` in `src/data/site.ts`. Keep the site hidden from Google until part E
- [x] **B3. Checks on GitHub.** No workflow exists. Run types, lint, unit tests and build on each push. No secrets
- [x] **B4. Backups.** Nothing is written about them. Write in the README how to restore the Neon database, and
      find out how long Neon keeps history on the current plan. Files in R2 have no second copy; propose one
- [x] **B5. Errors.** Logs are on, but nobody is told about a failure. Propose the simplest alert, do not set up
      an account
- [x] **B6. Security review** of `main...member-area`: who can open files, change records and approve
- [x] **B7. Old documents.** Add a line on top of `SPEC.md` that says it is finished history. Update `README.md`
      and `docs/rendering.md` for part A
- [ ] **B8. Load.** Check that lists and filters still work with 5,000 members in the test database, then remove
      those members

---

## Part C. Waiting for the association

- [ ] **C1. Fees.** Answered on 26 December, in rupees: archer 200, coach 400, team official 300, technical official
      400, fan 100, escort 100. Still open: once or every year, and before or after approval. Blocks online payment
      and the words about fees
- [ ] **C10. NSRS and AAI ID.** Asked for on 26 December as mandatory. Archers must say whether they have each one,
      and give the number if they do. To confirm: may beginners register without them?
- [ ] **C2. Validity.** Does membership end on 31 December, and who renews it? Blocks "Valid upto", renewal and
      "Renewal Pending"
- [ ] **C3. Domain name.** Blocks email: address checks, approval messages and resetting a password without help.
      Also blocks Google
- [ ] **C4. Points formula.** Blocks automatic rankings. Admins type them until then
- [ ] **C5. Content.** News, events, documents, photos, history, rules, compliance papers, social links and the
      Assamese name. Nothing was published on the live site on 26 December
- [ ] **C6. Wording.** Approve the card disclaimers, terms and privacy policy. May the India site's own text be
      used word for word? Permission is confirmed only for photos and icons
- [ ] **C7. Under 18.** Is it right to hide these names in results and lists?
- [ ] **C8. Eighth role.** Is "District Association" right?
- [ ] **C9. Committee list.** One row has a pen mark on paper (`src/data/committee.ts`, line 46). Does it stay?

## Part D. Decisions for Yash

- [ ] **D1.** Look at the screenshots and release `member-area`, or not
- [ ] **D2.** Make the GitHub repository private. `member-area` exists only on the laptop until it is pushed
- [ ] **D3.** Print mobile and email on the ID card, like the India site? Advice: no, because cards are shown to
      many people
- [ ] **D4.** Fans must upload identity papers and a signature. Advice: remove this, they do not need checking
- [ ] **D5.** Show the committee's mobile numbers? They are hidden now. Ask the association first

## Part E. Go live

In this order, after part A is approved.

- [ ] **E1.** Fast-forward `main` to `member-area` and push. Make the repository private first (D2)
- [ ] **E2.** Take a Neon snapshot of the live database
- [ ] **E3.** Run `npm run release`. It tests, applies files 008 and 009, completes entries made meanwhile, uploads, and checks
      the live site
- [ ] **E4.** On the live site: register a test person, approve, log in, download the card, then delete the person
- [ ] **E5.** The association gets its own admin account and changes the password. Remove accounts nobody uses
- [ ] **E6.** An admin publishes the first real content (C5)
- [ ] **E7.** Domain, after C3: connect it in Cloudflare, turn on "Always Use HTTPS", change `url` in
      `src/data/site.ts`, remove the `X-Robots-Tag` line in `public/_headers`, release, add it to Google Search Console
- [ ] **E8.** Email, after E7: address check, approval and rejection messages, reset of a forgotten password
- [ ] **E9.** Payment, after C1: approve, then pay, then card. The server must confirm the payment itself and
      never trust the browser. Use test mode first. The account at the payment company belongs to the association
- [ ] **E10.** Renewal, after C2: end date, reminder, renew, "Renewal Pending" list
- [ ] **E11.** Show the association how to approve, publish and enter results
- [ ] **E12.** Set a spending limit in Cloudflare

The site can open to the public after E6 with the temporary address. E7 to E10 can follow.

### Expected cost

Cloudflare's paid plan is $5 a month per account. File storage is free up to 10 GB, then about $0.02 per GB a
month. At an estimated 1.2 MB per member, 5,000 members need about 6 GB. Neon, the domain, email and payment fees
are extra and not priced here.

## Notes from the night session

Parts A and B were built in the night of 26 December, one commit for each step. Checked again the same day:

- All six roles at 1280 and 390 pixels, both PDFs of each, no accessibility findings. 383 checks of the public pages,
  393 with accounts and 21 unit tests pass.
- Not repeated: B8 (5,000 members), and removing each rule of the "New checks" line to see its check fail.
- Added after the client's answers: NSRS and AAI ID, both in the downloads, and the full profile for the office.
- A second review of `main` found problems, which are fixed on branch `nsrs-aai-ids`. Database file 008 was corrected
  before it ever reached the live database. File 009 is new.
- The account page loads 184 KB of JavaScript for a member and 198 KB for an admin. The limit is 200 KB.

Known and left as it is: the member list shows full photos as small pictures, and people who turn 18
may appear up to a day late.
