// Tests tournaments, entries, limits, travel and downloads as an admin and as a district officer.
// Start the site first with: npm run dev:login
import { execFileSync } from "node:child_process";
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
const sportsIds = { nsrsId: `NSRS-${run}`, aaiId: `AAI-${run}` };
const recurveMan = { playingCategory: "Recurve", gender: "Male", dob: "2000-01-31", phone: "9876543210", ...sportsIds };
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
const entriesBefore = (await read(officer.cookie).then((r) => r.json())).entries.length;
check("Remove asks first", entriesBefore === 3, entriesBefore);
await officerPage.getByRole("button", { name: "Yes, remove" }).click();
await officerPage.getByText("is no longer entered").waitFor();
await officerPage.getByRole("button", { name: `Enter Test trainer ${run}` }).click();
await officerPage.getByText(`Test trainer ${run} is entered`).waitFor();
check("an officer removes and enters in the browser", true);
const [removedLine] = await sql`select subject from activity where action = 'Removed entry' and subject like ${`%${run}%`}`;
check("a removed entry is in the activity list", removedLine?.subject.includes("Test trainer") && removedLine.subject.includes(name), removedLine?.subject);
const travel = { vehicle: "AS01 1234", persons: "4", arrivalDate: "2099-02-09", arrivalPlace: "Paltan Bazar, 9 am", departureDate: "2099-02-13", departurePlace: "Paltan Bazar, 5 pm", contactName: "=Rima", contactPhone: "9876543210" };
for (const [field, value] of Object.entries(travel)) await officerPage.locator(`[name="${field}"]`).fill(value);
await officerPage.locator('[name="mode"]').selectOption("Road");
await officerPage.getByRole("button", { name: "Save travel details" }).click();
await officerPage.getByText("Travel details saved").waitFor();
const overflow = await officerPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check("the page fits a phone", overflow <= 0, overflow);
const hidden = await read(otherOfficer.cookie).then((r) => r.json());
check("other districts cannot see the travel details", hidden.transport.length === 0);

// The tournament is saved, but the public files could not be written.
const warning = "Saved, but the website could not be updated yet.";
await adminPage.route("**/api/tournaments", (route) => {
  return route.request().method() === "POST" ? route.fulfill({ json: { ok: true, warning } }) : route.continue();
});
await adminPage.getByRole("button", { name: `Change ${name}` }).click();
await adminPage.getByRole("button", { name: "Save tournament" }).click();
await adminPage.getByText(warning).waitFor();
check("a warning closes the form, so nobody saves twice", (await adminPage.getByRole("button", { name: "Save tournament" }).count()) === 0);
await adminPage.unroute("**/api/tournaments");

// An old form of the tournament.
const readCup = async () => {
  const { tournaments } = await fetch(`${BASE}/api/tournaments`, { headers: { cookie: adminCookie } }).then((r) => r.json());
  return tournaments.find((tournament) => tournament.id === id);
};
const seenCup = await readCup();
const saveCup = (change) => post("/api/tournaments", { ...seenCup, maxArchers: "1", ...change }, { cookie: adminCookie }).then(statusOf);
check("a tournament can be changed", (await saveCup({ venue: "Tezpur" })) === 200 && (await readCup()).venue === "Tezpur");
check("an old form cannot overwrite a newer change", (await saveCup({ venue: "Jorhat" })) === 409 && (await readCup()).venue === "Tezpur");
check("a broken id does not make a new tournament", (await saveCup({ id: "x" })) === 400);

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
const summary = await adminPage.getByRole("region", { name: "Entries by district" }).locator("tr").last().innerText();
const [, ...counts] = summary.trim().split(/\s*\t\s*/);
const [{ count: entryTotal }] = await sql`
  select count(*)::int from entries join tournaments on tournaments.id = tournament_id where tournaments.name = ${name}
`;
const parts = counts.slice(0, -1).reduce((sum, count) => sum + Number(count), 0);
check("the summary counts every entry once", entryTotal > 0 && Number(counts.at(-1)) === entryTotal && parts === entryTotal, summary);
const entriesFile = await download("Download entries");
check("the entries file has everyone", entriesFile.trim().split("\r\n").length === 5, entriesFile);
const idCells = `"${sportsIds.nsrsId}","${sportsIds.aaiId}","2000-01-31"`;
const hasIdHeads = entriesFile.includes('"NSRS ID","AAI ID","Date of birth"');
check("the entries file has the IDs beside the birth date", hasIdHeads && entriesFile.includes(idCells), entriesFile);
check("the travel file is safe to open in Excel", (await download("Download travel")).includes(`"'=Rima"`));
if (process.env.SHOTS) {
  await adminPage.screenshot({ path: `${process.env.SHOTS}/tournament.png`, fullPage: true });
  await officerPage.screenshot({ path: `${process.env.SHOTS}/tournament-phone.png`, fullPage: true });
}

// Rules that depend on time and role.
const { cookie: memberCookie } = await logIn(emailOf("woman"), archer.password);
const me = await fetch(`${BASE}/api/me`, { headers: { cookie: memberCookie } }).then((r) => r.json());
check("a member sees the tournament they are entered in", me.entries.some((entry) => entry.name === name));
const memberPage = await browser.newPage({ viewport: { width: 390, height: 900 } });
memberPage.on("pageerror", (error) => problems.push(error.message));
await memberPage.goto(`${BASE}/login`);
await memberPage.getByLabel("Email / Username").fill(emailOf("woman"));
await memberPage.getByLabel("Password", { exact: true }).fill(archer.password);
await memberPage.getByRole("button", { name: "Log in" }).click();
await memberPage.getByRole("button", { name: "Overview", exact: true }).click();
await memberPage.getByRole("heading", { name: "Your next tournament" }).waitFor();
check("the overview names the next tournament", await memberPage.getByText(name).first().isVisible());
await memberPage.getByRole("button", { name: "See all my tournaments" }).click();
check("it opens the list of tournaments", await memberPage.getByRole("heading", { name: "Past tournaments" }).isVisible());
if (process.env.SHOTS) await memberPage.screenshot({ path: `${process.env.SHOTS}/my-tournaments.png`, fullPage: true });
check("members cannot open entries", (await read(memberCookie)).status === 403);
// The woman moves to another district and category. The entry stays with the district that made it.
await sql`
  update user_roles set details = details || '{"playingCategory":"Compound"}'::jsonb,
    district_association_id = (select id from district_associations where name = 'Bajali')
  where id = ${woman}`;
const afterMove = await read(officer.cookie).then((r) => r.json());
const movedEntry = afterMove.entries.find(({ fullName }) => fullName.includes(" woman "));
check("an entry stays with its district and category", movedEntry?.district === "Majuli" && movedEntry.category === "Recurve");
check("but the old district no longer sees the phone number", movedEntry.phone === null && movedEntry.dob === null);
check("nor the sports IDs", movedEntry.nsrsId === null && movedEntry.aaiId === null);
const otherView = await read(otherOfficer.cookie).then((r) => r.json());
check("the new district does not get the entry", !otherView.entries.some(({ fullName }) => fullName.includes(" woman ")));
await sql`
  update user_roles set details = details || '{"playingCategory":"Recurve"}'::jsonb,
    district_association_id = (select id from district_associations where name = 'Majuli')
  where id = ${woman}`;
// Entries that the old code made during a release have no district. A result keeps the district of its day.
await sql`update entries set district_association_id = null, result_district = 'Bajali' where id = ${movedEntry.entryId}`;
execFileSync(process.execPath, ["scripts/fill-entries.mjs"], { env: process.env });
const [filled] = await sql`
  select name from entries join district_associations on district_associations.id = district_association_id
  where entries.id = ${movedEntry.entryId}`;
check("an unfinished entry gets the district of its result", filled?.name === "Bajali", filled?.name);
await sql`
  update entries set result_district = null,
    district_association_id = (select id from district_associations where name = 'Majuli')
  where id = ${movedEntry.entryId}`;
check("officers cannot create tournaments", (await post("/api/tournaments", {}, { cookie: officer.cookie })).status === 403);
check("a tournament with entries cannot be deleted", (await post("/api/tournaments/delete", { id }, { cookie: adminCookie })).status === 409);
await sql`update tournaments set entry_deadline = current_date - 2 where id = ${id}`;

// Results. The woman is made a child here: her name must never be public.
/** Sends results as someone who has the newest ones on the screen. */
async function sendResults(results, cookie = adminCookie) {
  const rows = await sql`select id, place, score from entries where tournament_id = ${id}`;
  const seen = new Map(rows.map(({ id: entryId, place, score }) => [entryId, { seenPlace: place, seenScore: score }]));
  const sent = results.map((result) => ({ ...seen.get(result.entryId), ...result }));
  return post("/api/results", { tournamentId: id, results: sent }, { cookie });
}
const show = (isPublic, cookie = adminCookie) => post("/api/results/public", { tournamentId: id, isPublic }, { cookie });
const readPublic = () => fetch(`${BASE}/api/results`).then((r) => r.json());
const findPublic = async () => (await readPublic()).tournaments?.find((tournament) => tournament.id === id);
const entered = (await read(adminCookie).then((r) => r.json())).entries;
const findEntry = (key) => entered.find(({ fullName }) => fullName.includes(` ${key} `));
const man = findEntry("outsider");
const child = findEntry("woman");
const resultOf = (entry, place, score) => ({ entryId: entry.entryId, place, score });
check("results wait for the first day", (await sendResults([resultOf(man, 1, 650)])).status === 409);

const childDob = `${new Date().getFullYear() - 12}-01-01`;
await sql`update user_roles set details = details || ${JSON.stringify({ dob: childDob })}::jsonb where id = ${woman}`;
await sql`update tournaments set start_date = current_date - 1, end_date = current_date where id = ${id}`;
check("results cannot be shown before there are any", (await show(true)).status === 409);
check("officers cannot save results", (await sendResults([resultOf(man, 1, 650)], officer.cookie)).status === 403);
check("officers cannot show results", (await show(true, officer.cookie)).status === 403);
check("visitors cannot save results", (await sendResults([resultOf(man, 1, 650)], "")).status === 401);
check("a wrong place is refused", (await sendResults([resultOf(man, 0, 650)])).status === 400);
const withCoach = await sendResults([resultOf(man, 9, 9), resultOf(findEntry("trainer"), 1, 1)]);
const afterCoach = await sql`select place from entries where id = ${man.entryId}`;
check("a coach has no result, and nothing else is saved", withCoach.status === 409 && afterCoach[0].place === null);

await adminPage.getByRole("button", { name: "Back to tournaments" }).click();
await adminPage.getByRole("button", { name: `Entries of ${name}` }).click();
const resultsForm = adminPage.getByRole("form", { name: "Results" });
await resultsForm.getByLabel(`Place of ${man.fullName}`).fill("1");
await resultsForm.getByLabel(`Score of ${man.fullName}`).fill("650");
await resultsForm.getByLabel(`Place of ${child.fullName}`).fill("1");
await resultsForm.getByRole("button", { name: "Save results" }).click();
await adminPage.getByText("Results saved.").waitFor();
check("saved results are not public yet", !(await findPublic()));

// Someone else corrects a result while this admin has the form open.
const readMan = async () => (await sql`select place, score from entries where id = ${man.entryId}`)[0];
await sql`update entries set score = 655 where id = ${man.entryId}`;
await resultsForm.getByLabel(`Score of ${child.fullName}`).fill("500");
await resultsForm.getByRole("button", { name: "Save results" }).click();
await resultsForm.getByLabel(`Score of ${man.fullName}`).and(adminPage.locator('[value="655"]')).waitFor();
check("a saved draft does not hide the correction of someone else", (await readMan()).score === 655);
await sql`update entries set score = 656 where id = ${man.entryId}`;
await resultsForm.getByLabel(`Score of ${man.fullName}`).fill("600");
await resultsForm.getByRole("button", { name: "Save results" }).click();
await adminPage.getByText("Someone else changed one of these results").waitFor();
check("nor can it be overwritten unseen", (await readMan()).score === 656);
const twoResults = [600, 601].map((score) => ({ ...resultOf(man, 1, score), seenPlace: 1, seenScore: 656 }));
const race = (await Promise.all(twoResults.map((result) => sendResults([result])))).map(statusOf).sort();
check("of two results at the same moment, one is refused", race.join() === "200,409", race.join());
await sql`update entries set score = 650 where id = ${man.entryId}`;
await adminPage.getByRole("button", { name: "Back to tournaments" }).click();
await adminPage.getByRole("button", { name: `Entries of ${name}` }).click();
const draft = await read(otherOfficer.cookie).then((r) => r.json());
check("officers do not see them yet", draft.entries[0].place === null && draft.entries[0].score === null);

await resultsForm.getByRole("button", { name: "Show on website" }).click();
await adminPage.getByText("The results are on the website.").waitFor();
const shown = await findPublic();
const shownMan = shown.results.find(({ fullName }) => fullName === man.fullName);
check("the public file has the result", shownMan?.place === 1 && shownMan.score === 650 && shownMan.district === "Bajali");
const isChildHidden = shown.results.length === 2 && !JSON.stringify(await readPublic()).includes(child.fullName);
check("a child's place is shown without the name", isChildHidden, JSON.stringify(shown.results));
await sql`
  insert into user_roles (user_id, role, status, details)
  select user_id, 'fan', 'pending', ${JSON.stringify({ dob: childDob })}::jsonb from user_roles where id = ${outsider}`;
await show(true);
check("a birth date under 18 in another role hides the name too", !JSON.stringify(await findPublic()).includes(man.fullName));
await sql`delete from user_roles where role = 'fan' and user_id = (select user_id from user_roles where id = ${outsider})`;
await show(true);
check("the public file has no private details", !/@|9876543210|2000-01-31/.test(JSON.stringify(shown)));

const publicPage = await browser.newPage({ viewport: { width: 390, height: 900 } });
publicPage.on("pageerror", (error) => problems.push(error.message));
await publicPage.goto(`${BASE}/results`);
const publicCard = publicPage.locator("details").filter({ hasText: name });
if (!(await publicCard.evaluate((card) => card.open))) await publicCard.locator("summary").click();
await publicCard.getByText(man.fullName).waitFor();
const cardText = await publicCard.innerText();
check("visitors see the result, medal and group", cardText.includes("Gold") && cardText.includes("Recurve Men"));
check("and no child's name", cardText.includes("Name not shown") && !cardText.includes(child.fullName));
const publicOverflow = await publicPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check("the results page fits a phone", publicOverflow <= 0, publicOverflow);
if (process.env.SHOTS) {
  await publicPage.screenshot({ path: `${process.env.SHOTS}/results-phone.png` });
  await publicPage.setViewportSize({ width: 1280, height: 900 });
  await publicPage.screenshot({ path: `${process.env.SHOTS}/results.png` });
  await adminPage.screenshot({ path: `${process.env.SHOTS}/results-form.png`, fullPage: true });
}
const winner = await logIn(emailOf("outsider"), archer.password);
const winnerMe = await fetch(`${BASE}/api/me`, { headers: { cookie: winner.cookie } }).then((r) => r.json());
check("the archer sees their own result", winnerMe.entries.find((entry) => entry.name === name)?.place === 1);
await sql`update tournaments set entry_deadline = current_date - 4, start_date = current_date - 3, end_date = current_date - 2 where id = ${id}`;
await memberPage.reload();
await memberPage.getByRole("button", { name: "Tournaments", exact: true }).click();
const pastPanel = memberPage.locator("section").filter({ has: memberPage.getByRole("heading", { name: "Past tournaments" }) });
await pastPanel.getByText(name).waitFor();
check("a finished tournament moves to the past ones, with the result", await pastPanel.getByText("Place 1").isVisible());

// A name that nobody has approved yet must not be published.
await sql`update user_roles set status = 'pending' where id = ${outsider}`;
await sendResults([resultOf(man, 1, 652)]);
const unapproved = (await findPublic()).results.find(({ score }) => score === 652);
check("the name of someone waiting for approval is not public", unapproved.fullName === null, unapproved.fullName);
await sql`update user_roles set status = 'active' where id = ${outsider}`;

await sql`update user_roles set details = details || '{"playingCategory":"Compound"}'::jsonb where id = ${outsider}`;
await sendResults([resultOf(man, 1, 651)]);
const moved = (await findPublic()).results.find(({ fullName }) => fullName === man.fullName);
check("a later change of category does not move old results", moved.category === "Recurve" && moved.score === 651);

await sql`
  update tournaments set entry_deadline = today.day, start_date = today.day, end_date = today.day
  from (select (now() at time zone 'Asia/Kolkata')::date as day) today where id = ${id}`;
const removal = await post("/api/entries/remove", { entryId: man.entryId }, { cookie: otherOfficer.cookie });
check("officers cannot remove an entry with a result", removal.status === 409, removal.status);
await sql`update tournaments set entry_deadline = current_date - 2 where id = ${id}`;

await resultsForm.getByRole("button", { name: "Hide from website" }).click();
await adminPage.getByText("no longer on the website").waitFor();
check("hidden results leave the public file", !(await findPublic()));
await show(true);

const mine = own.entries.find((entry) => entry.fullName.includes("woman"));
check("after the deadline officers cannot remove", (await post("/api/entries/remove", { entryId: mine.entryId }, { cookie: officer.cookie })).status === 409);
await post("/api/entries/remove", { entryId: mine.entryId }, { cookie: adminCookie });
check("after the deadline nobody is entered", (await enter(woman)).status === 409);

for (const { entryId } of (await read(adminCookie).then((r) => r.json())).entries) {
  await post("/api/entries/remove", { entryId }, { cookie: adminCookie });
}
check("results leave with the entries", !(await findPublic()));
check("an empty tournament can be deleted", (await post("/api/tournaments/delete", { id }, { cookie: adminCookie })).status === 200);
check("no page errors", problems.length === 0, problems.join(" | "));
await browser.close();
await sql`delete from users where email like ${`%-${run}@example.test`}`;
finish();
