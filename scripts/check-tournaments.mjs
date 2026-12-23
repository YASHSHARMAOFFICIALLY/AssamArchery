// Tests tournaments, entries, limits, travel and downloads as an admin and as a district officer.
// Start the site first with: npm run dev:login
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { BASE, check, findAccount, finish, logIn, post, sql } from "./test-helpers.mjs";

const run = Date.now();
const emailOf = (key) => `${key}-${run}@example.test`;
await sql`delete from attempts`;
// Left behind when an earlier run stopped halfway.
await sql`delete from entries using tournaments where tournaments.id = tournament_id and name ~ '^(Test|Other) Cup [0-9]{13}$'`;
await sql`delete from tournaments where name ~ '^(Test|Other) Cup [0-9]{13}$'`;
await sql`delete from users where email ~ '^(first|second|woman|compound|outsider|trainer|majuli|bajali)-[0-9]{13}@example[.]test$'`;

const admin = findAccount("admin");
const archer = findAccount("archer");
const { cookie: adminCookie } = await logIn(admin.login, admin.password);

/** Adds an approved member straight to the database, with the test archer's password. */
async function addMember(key, district, details, role = "archer") {
  const [row] = await sql`
    with person as (
      insert into users (email, full_name, password_hash)
      select ${emailOf(key)}, ${`Test ${key} ${run}`}, password_hash from users where email = ${archer.login}
      returning id
    )
    insert into user_roles (user_id, role, status, member_id, details, district_association_id)
    select person.id, ${role}, 'active', ${`T-${key}-${run}`}, ${JSON.stringify(details)}::jsonb, district_associations.id
    from person, district_associations where district_associations.name = ${district}
    returning id`;
  return row.id;
}
const recurveMan = { playingCategory: "Recurve", gender: "Male", dob: "2000-01-31", phone: "9876543210" };
const [first, second, woman, compound, outsider, coach] = await Promise.all([
  addMember("first", "Majuli", recurveMan),
  addMember("second", "Majuli", recurveMan),
  addMember("woman", "Majuli", { ...recurveMan, gender: "Female" }),
  addMember("compound", "Majuli", { ...recurveMan, playingCategory: "Compound" }),
  addMember("outsider", "Bajali", recurveMan),
  addMember("trainer", "Majuli", { gender: "Male" }, "coach"),
]);
async function addOfficer(key, district) {
  const body = { fullName: `Officer ${key}`, email: emailOf(key), district };
  const { password } = await post("/api/districts", body, { cookie: adminCookie }).then((r) => r.json());
  return { password, ...(await logIn(emailOf(key), password)) };
}
const [officer, otherOfficer] = await Promise.all([addOfficer("majuli", "Majuli"), addOfficer("bajali", "Bajali")]);

const browser = await chromium.launch({ channel: "chrome", headless: true });
const problems = [];
async function signIn(login, password, width) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  page.setDefaultTimeout(15_000);
  page.on("pageerror", (error) => problems.push(error.message));
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email / Username").fill(login);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL("**/account");
  return page;
}
const [adminPage, officerPage] = await Promise.all([
  signIn(admin.login, admin.password, 1280),
  signIn(emailOf("majuli"), officer.password, 390),
]);

// The admin creates a tournament with one place per category and gender.
const name = `Test Cup ${run}`;
await adminPage.getByRole("button", { name: "Tournaments", exact: true }).click();
await adminPage.getByRole("button", { name: "Add tournament" }).click();
const answers = { name, venue: "Guwahati", startDate: "2099-02-10", endDate: "2099-02-09", entryDeadline: "2099-02-01", maxArchers: "1" };
for (const [field, value] of Object.entries(answers)) await adminPage.locator(`form [name="${field}"]`).fill(value);
await adminPage.locator('form [name="level"]').selectOption("State");
await adminPage.getByLabel("Recurve", { exact: true }).check();
await adminPage.getByRole("button", { name: "Save tournament" }).click();
await adminPage.getByText("The last day must not be before").waitFor();
check("a tournament cannot end before it starts", true);
await adminPage.locator('form [name="endDate"]').fill("2099-02-12");
await adminPage.getByRole("button", { name: "Save tournament" }).click();
await adminPage.getByText("Saved. It is also shown in the calendar").waitFor();
const [{ id }] = await sql`select id from tournaments where name = ${name}`;
const published = await fetch(`${BASE}/api/content`).then((r) => r.text());
check("the tournament is in the public calendar", published.includes(name));

const enter = (memberId, cookie = officer.cookie) => post("/api/entries", { tournamentId: id, memberId }, { cookie });
const statusOf = (response) => response.status;
check("an officer cannot enter another district's archer", (await enter(outsider)).status === 409);
check("an archer of another category cannot be entered", (await enter(compound)).status === 409);
const together = (await Promise.all([enter(first), enter(second)])).map(statusOf).sort();
check("two at once for the last place: only one gets it", together.join() === "200,409", together.join());
check("a woman has her own place", (await enter(woman)).status === 200);
check("coaches do not use an archer's place", (await enter(coach)).status === 200);
check("nobody is entered twice", (await enter(coach)).status === 409);
check("another district has its own places", (await enter(outsider, otherOfficer.cookie)).status === 200);

const read = (cookie) => fetch(`${BASE}/api/tournament?id=${id}`, { headers: { cookie } });
const own = await read(officer.cookie).then((r) => r.json());
check("an officer sees only their entries", own.entries.length === 3 && own.entries.every((e) => e.district === "Majuli"));
const all = await read(adminCookie).then((r) => r.json());
check("the admin sees every entry", all.entries.length === 4, all.entries.length);
const foreign = all.entries.find((entry) => entry.district === "Bajali");
check("an officer cannot remove another district's entry", (await post("/api/entries/remove", { entryId: foreign.entryId }, { cookie: officer.cookie })).status === 409);

// The officer works on a phone.
await officerPage.getByRole("button", { name: "Tournaments", exact: true }).click();
await officerPage.getByRole("button", { name: `Entries of ${name}` }).click();
await officerPage.getByRole("button", { name: `Remove Test trainer ${run}` }).click();
await officerPage.getByText("is no longer entered").waitFor();
await officerPage.getByRole("button", { name: `Enter Test trainer ${run}` }).click();
await officerPage.getByText(`Test trainer ${run} is entered`).waitFor();
check("an officer removes and enters in the browser", true);
const travel = { vehicle: "AS01 1234", persons: "4", arrivalDate: "2099-02-09", arrivalPlace: "Paltan Bazar, 9 am", departureDate: "2099-02-13", departurePlace: "Paltan Bazar, 5 pm", contactName: "=Rima", contactPhone: "9876543210" };
for (const [field, value] of Object.entries(travel)) await officerPage.locator(`[name="${field}"]`).fill(value);
await officerPage.locator('[name="mode"]').selectOption("Road");
await officerPage.getByRole("button", { name: "Save travel details" }).click();
await officerPage.getByText("Travel details saved").waitFor();
const overflow = await officerPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check("the page fits a phone", overflow <= 0, overflow);
const hidden = await read(otherOfficer.cookie).then((r) => r.json());
check("other districts cannot see the travel details", hidden.transport.length === 0);

const otherCup = { ...answers, name: `Other Cup ${run}`, endDate: "2099-02-12", level: "State", categories: ["Compound"] };
await post("/api/tournaments", otherCup, { cookie: adminCookie });
await adminPage.getByRole("button", { name: "Districts", exact: true }).click();
await adminPage.getByRole("button", { name: "Tournaments", exact: true }).click();
await adminPage.getByRole("button", { name: `Change ${name}` }).click();
await adminPage.getByRole("button", { name: `Change Other Cup ${run}` }).click();
const shownName = await adminPage.locator('form [name="name"]').inputValue();
check("the form follows the tournament being changed", shownName === otherCup.name, shownName);
await adminPage.getByRole("button", { name: `Delete Other Cup ${run}` }).click();
await adminPage.getByRole("button", { name: "Yes, delete" }).click();
await adminPage.getByText("Deleted.").waitFor();

await adminPage.getByRole("button", { name: `Entries of ${name}` }).click();
await adminPage.getByText("Paltan Bazar, 9 am").waitFor();
async function download(button) {
  const [file] = await Promise.all([adminPage.waitForEvent("download"), adminPage.getByRole("button", { name: button }).click()]);
  return readFileSync(await file.path(), "utf8");
}
const entriesFile = await download("Download entries");
check("the entries file has everyone", entriesFile.trim().split("\r\n").length === 5, entriesFile);
check("the travel file is safe to open in Excel", (await download("Download travel")).includes(`"'=Rima"`));
if (process.env.SHOTS) {
  await adminPage.screenshot({ path: `${process.env.SHOTS}/tournament.png`, fullPage: true });
  await officerPage.screenshot({ path: `${process.env.SHOTS}/tournament-phone.png`, fullPage: true });
}

// Rules that depend on time and role.
const { cookie: memberCookie } = await logIn(emailOf("woman"), archer.password);
const me = await fetch(`${BASE}/api/me`, { headers: { cookie: memberCookie } }).then((r) => r.json());
check("a member sees the tournament they are entered in", me.entries.some((entry) => entry.name === name));
check("members cannot open entries", (await read(memberCookie)).status === 403);
check("officers cannot create tournaments", (await post("/api/tournaments", {}, { cookie: officer.cookie })).status === 403);
check("a tournament with entries cannot be deleted", (await post("/api/tournaments/delete", { id }, { cookie: adminCookie })).status === 409);
await sql`update tournaments set entry_deadline = current_date - 2 where id = ${id}`;
const mine = own.entries.find((entry) => entry.fullName.includes("woman"));
check("after the deadline officers cannot remove", (await post("/api/entries/remove", { entryId: mine.entryId }, { cookie: officer.cookie })).status === 409);
await post("/api/entries/remove", { entryId: mine.entryId }, { cookie: adminCookie });
check("after the deadline nobody is entered", (await enter(woman)).status === 409);

for (const { entryId } of (await read(adminCookie).then((r) => r.json())).entries) {
  await post("/api/entries/remove", { entryId }, { cookie: adminCookie });
}
check("an empty tournament can be deleted", (await post("/api/tournaments/delete", { id }, { cookie: adminCookie })).status === 200);
check("no page errors", problems.length === 0, problems.join(" | "));
await browser.close();
await sql`delete from users where email like ${`%-${run}@example.test`}`;
finish();
