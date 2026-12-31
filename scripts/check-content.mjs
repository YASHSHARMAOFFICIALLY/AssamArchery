// Publishes one item of every kind as an admin, looks for it on the public pages, changes and
// deletes it. Start the site first with: npm run dev:login
import { chromium } from "playwright-core";
import { contentForms } from "../src/lib/content.ts";
import { BASE, check, findAccount, finish, logIn, post, sql } from "./test-helpers.mjs";

const run = Date.now();
// Left by a tournament check that was interrupted. They would still be on the website.
await sql`delete from entries using tournaments where tournaments.id = tournament_id and name ~ '^(Test|Other) Cup [0-9]{13}$'`;
await sql`delete from tournaments where name ~ '^(Test|Other) Cup [0-9]{13}$'`;
await sql`delete from attempts`;
// Only this script adds content to the test database.
await sql`delete from content`;

const browser = await chromium.launch({ channel: "chrome", headless: true });
const problems = [];

async function openPage(width = 1280) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  page.setDefaultTimeout(15_000);
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  return page;
}

const painter = await openPage(800);
await painter.setContent("<body style='background:linear-gradient(teal,gold)'>");
const photo = { name: "photo.png", mimeType: "image/png", buffer: await painter.screenshot() };
const pdf = { name: "file.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test document") };

const admin = findAccount("admin");
const { cookie } = await logIn(admin.login, admin.password);
const member = findAccount("archer");
const { cookie: memberCookie } = await logIn(member.login, member.password);

const page = await openPage();
await page.goto(`${BASE}/login`);
await page.getByLabel("Email / Username").fill(admin.login);
await page.getByLabel("Password", { exact: true }).fill(admin.password);
await page.getByRole("button", { name: "Log in" }).click();
await page.waitForURL("**/account");
await page.getByRole("button", { name: "Website", exact: true }).click();
const kindSelect = page.getByLabel("What do you want to publish?");

const answers = { anyDate: "2027-02-14", year: "2021", number: "7", link: "/events", email: "office@example.test", phone: "9876543210" };
const nameOf = (kind) => `Test ${kind} ${run}`;

async function publish(kind, special = {}) {
  await kindSelect.selectOption(kind);
  for (const [index, field] of contentForms[kind].fields.entries()) {
    const input = page.locator(`form [name="${field.name}"]`);
    const value = special[field.name] ?? answers[field.kind] ?? (index === 0 ? nameOf(kind) : `Text of ${kind}`);
    if (field.kind === "image") await input.setInputFiles(photo);
    else if (field.kind === "document") await input.setInputFiles(pdf);
    else if (field.kind === "select") await input.selectOption(special[field.name] ?? field.options[0]);
    else await input.fill(value);
  }
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await page.getByText("Published. The website shows it").waitFor();
}
// The announcement covers the page, so it is published after the other pages are checked.
const kinds = Object.keys(contentForms).filter((kind) => kind !== "announcement");
const specials = {
  ranking: { name: nameOf("ranking"), previousRank: "9" },
  page: { page: "Safeguarding" },
};
for (const kind of kinds) await publish(kind, specials[kind]);
await publish("team", { name: nameOf("committee member"), group: "Committees", committee: nameOf("committee") });
await publish("medal", { event: nameOf("old medal"), date: "2020-01-01", gold: "3", silver: "0", bronze: "1" });
await publish("document", { title: nameOf("senior record"), category: "Records", ageGroup: "Senior" });
await publish("document", { title: nameOf("junior record"), category: "Records", ageGroup: "Junior" });
await publish("document", { title: nameOf("rule"), category: "Rules" });
await publish("event", { title: nameOf("old event"), startDate: "2020-01-01", endDate: "2020-01-02" });
check("an admin publishes every kind", true);

// What visitors see, on a phone and on a computer.
const expected = {
  "/": [nameOf("notice"), nameOf("slide"), nameOf("news"), nameOf("event"), nameOf("document"), nameOf("achievement"), nameOf("ranking"), nameOf("quicklink")],
  "/news": [nameOf("news")],
  "/events": [nameOf("event"), nameOf("old event")],
  "/calendar": [nameOf("event"), "Organised by Text of event", "Open the circular"],
  "/achievements": [nameOf("achievement"), nameOf("medal"), nameOf("old medal"), nameOf("awardee")],
  "/rankings": [nameOf("ranking")],
  "/documents": [nameOf("document")],
  "/rules": [nameOf("rule")],
  "/district-associations": ["Bajali"],
  "/records": [nameOf("senior record"), nameOf("junior record")],
  "/safeguarding": ["Text of page"],
  "/government-compliance": ["Right to Information", "Annual Accounts", "Safeguarding", "Sanction Orders"],
  "/office-staff": [nameOf("team"), "Text of team"],
  "/committees": [nameOf("committee"), nameOf("committee member")],
  "/history": [nameOf("history")],
  "/office-bearers": [nameOf("person")],
  "/about": [nameOf("contact"), "office@example.test"],
};
async function checkVisitor(route, width) {
  const visitor = await openPage(width);
  await visitor.goto(BASE + route, { waitUntil: "networkidle", timeout: 30_000 });
  for (const text of expected[route]) {
    const count = await visitor.getByText(text).count();
    check(`${route} at ${width} shows ${text.replace(` ${run}`, "")}`, count > 0);
  }
  const overflow = await visitor.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`${route} at ${width} fits the screen`, overflow <= 0, overflow);
  if (process.env.SHOTS) {
    await visitor.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 400) {
        window.scrollTo({ top: y, behavior: "instant" });
        await new Promise((resolve) => setTimeout(resolve, 40));
      }
    });
    await visitor.waitForTimeout(600);
    await visitor.screenshot({ path: `${process.env.SHOTS}/c${route.replace("/", "-")}${width}.png`, fullPage: true });
  }
  await visitor.close();
}
const visits = Object.keys(expected).flatMap((route) => [390, 1440].map((width) => [route, width]));
await Promise.all([1, 2, 3, 4].map(async () => {
  while (visits.length > 0) await checkVisitor(...visits.pop());
}));

const visitor = await openPage(390);
await visitor.goto(`${BASE}/gallery`);
await visitor.getByRole("button", { name: "Text of photo (1)" }).click();
const galleryImage = visitor.getByAltText(nameOf("photo"));
await galleryImage.waitFor();
await galleryImage.scrollIntoViewIfNeeded();
check("the gallery photo loads", await galleryImage.evaluate((image) => image.decode().then(() => image.naturalWidth > 0)));
await visitor.getByRole("button", { name: "Videos", exact: true }).click();
check("the video gallery lists the video", await visitor.getByRole("link", { name: nameOf("video") }).isVisible());

await visitor.goto(`${BASE}/achievements`);
const totals = visitor.locator("tfoot td");
await totals.first().waitFor();
check("medals are added up", (await totals.allInnerTexts()).join() === "10,7,8,25", (await totals.allInnerTexts()).join());
await visitor.getByLabel("Year", { exact: true }).selectOption("2020");
check("the year filter changes the total", (await totals.allInnerTexts()).join() === "3,0,1,4", (await totals.allInnerTexts()).join());

await visitor.goto(`${BASE}/records`);
await visitor.getByLabel("Age group").selectOption("Junior");
check("the filter keeps a matching record", await visitor.getByText(nameOf("junior record")).isVisible());
check("and hides the others", (await visitor.getByText(nameOf("senior record")).count()) === 0);
await visitor.goto(`${BASE}/rankings`);
await visitor.getByLabel("Up", { exact: true }).waitFor();
check("a better rank shows an arrow up", true);

/** A card that waits for its fade is in the page, but nobody can see it. */
async function hasFadedIn(card) {
  await card.waitFor();
  await card.scrollIntoViewIfNeeded();
  await visitor.waitForTimeout(1000);
  return card.evaluate((start) => {
    for (let element = start; element; element = element.parentElement) {
      if (Number(getComputedStyle(element).opacity) < 1) return false;
    }
    return true;
  });
}
await visitor.goto(`${BASE}/achievements`);
const awardCard = visitor.getByRole("heading", { name: nameOf("achievement") });
check("the award cards can be seen", await hasFadedIn(awardCard));
await visitor.goto(`${BASE}/news`);
check("the news cards can be seen", await hasFadedIn(visitor.getByText(nameOf("news"))));

await visitor.getByText(nameOf("news")).click();
await visitor.getByText("Text of news").waitFor();
check("a news item opens its full text", (await visitor.title()).startsWith(nameOf("news")), await visitor.title());

await visitor.goto(BASE);
await visitor.getByText(nameOf("event")).waitFor();
check("finished events are not on the home page", (await visitor.getByText(nameOf("old event")).count()) === 0);

// The announcement opens once per visit, and not after its last day.
await publish("announcement", { title: nameOf("announcement"), lastDay: "2020-01-01" });
const earlyGuest = await openPage(390);
await earlyGuest.goto(BASE, { waitUntil: "networkidle" });
check("an old announcement stays closed", !(await earlyGuest.getByRole("dialog").isVisible()));
await earlyGuest.close();
await publish("announcement");
// A new visitor, because a browser keeps published content for a minute.
const guest = await openPage(390);
await guest.goto(BASE);
const popup = guest.getByRole("dialog", { name: nameOf("announcement") });
await popup.waitFor();
if (process.env.SHOTS) await guest.screenshot({ path: `${process.env.SHOTS}/announcement.png` });
await popup.getByRole("button", { name: "Close" }).click();
await guest.goto(`${BASE}/news`, { waitUntil: "networkidle" });
check("a closed announcement stays closed", !(await guest.getByRole("dialog").isVisible()));
await guest.close();

// Changing and deleting.
await kindSelect.selectOption("news");
const [before] = await sql`select id, files from content where kind = 'news'`;
await page.getByRole("button", { name: `Change ${nameOf("news")}` }).click();
await page.locator('form [name="title"]').fill(`Changed ${run}`);
await page.getByRole("button", { name: "Publish", exact: true }).click();
await page.getByText("Published. The website shows it").waitFor();
const [after] = await sql`select id, files, answers from content where kind = 'news'`;
check("changing keeps the photo", after.id === before.id && after.files.image.key === before.files.image.key);
check("changing keeps the other answers", after.answers.title === `Changed ${run}` && after.answers.body === "Text of news");

// The way a second admin's old form would send it.
async function sendChange(data) {
  const body = new FormData();
  body.set("data", JSON.stringify(data));
  const response = await fetch(`${BASE}/api/content/items`, { method: "POST", headers: { Origin: BASE, cookie }, body });
  return response.status;
}
const readItems = (kind) => fetch(`${BASE}/api/content/items?kind=${kind}`, { headers: { cookie } }).then((r) => r.json());
const { items: [person] } = await readItems("person");
const personData = { ...person, kind: "person", removedFiles: ["image"] };
check("an old form cannot overwrite a newer change", (await sendChange({ ...personData, version: "2020-01-01" })) === 409);
check("an optional photo can be removed", (await sendChange(personData)) === 200);
const { items: [bare] } = await readItems("person");
const photoStatus = (await fetch(BASE + person.image)).status;
check("and leaves the website and the storage", Boolean(person.image) && !bare.image && photoStatus === 404, photoStatus);

const imageUrl = `${BASE}${before.files.image.key.replace("public/", "/api/files/")}`;
check("published photos are cached", (await fetch(imageUrl)).headers.get("cache-control").includes("immutable"));
await page.locator('form [name="title"]').fill("A draft");
await page.getByRole("button", { name: `Delete Changed ${run}` }).click();
await page.getByRole("button", { name: "Yes, delete" }).click();
await page.getByText("Deleted. It leaves the website").waitFor();
check("deleting keeps a draft", (await page.locator('form [name="title"]').inputValue()) === "A draft");
const published = await fetch(`${BASE}/api/content`).then((response) => response.json());
check("a deleted item leaves the website", !published.news);
check("and its photo is deleted too", (await fetch(imageUrl)).status === 404);

// People who may not publish.
const items = "/api/content/items";
check("members cannot read the editor", (await fetch(`${BASE}${items}?kind=news`, { headers: { cookie: memberCookie } })).status === 403);
const form = new FormData();
form.set("data", JSON.stringify({ kind: "notice", text: "Hacked", isNew: "Yes" }));
const attempt = (cookieText) => fetch(BASE + items, { method: "POST", headers: { Origin: BASE, cookie: cookieText }, body: form });
check("members cannot publish", (await attempt(memberCookie)).status === 403);
check("visitors cannot publish", (await attempt("")).status === 401);
check("members cannot delete", (await post("/api/content/delete", { id: before.id }, { cookie: memberCookie })).status === 403);
const privatePaths = ["/api/files/../members/x.pdf", "/api/files/content.json", "/api/files/%2e%2e%2fmembers"];
for (const path of privatePaths) check(`${path} is refused`, (await fetch(BASE + path)).status >= 400);

// Guessing a password. A made-up login, so no real account is locked.
const guess = () => post("/api/login", { login: `guess-${run}@example.test`, password: "wrong" });
const guesses = [];
for (let i = 0; i < 9; i++) guesses.push((await guess()).status);
check("the ninth wrong password is locked out", guesses.join() === `${"401,".repeat(8)}429`, guesses);

// Tidy up the way an admin would, so no files are left behind.
for (const { id } of await sql`select id from content`) await post("/api/content/delete", { id }, { cookie });
const empty = await fetch(`${BASE}/api/content`).then((response) => response.text());
check("everything can be deleted again", empty === "{}", empty);
check("no page errors", problems.length === 0, problems.join(" | "));
await browser.close();
finish();
