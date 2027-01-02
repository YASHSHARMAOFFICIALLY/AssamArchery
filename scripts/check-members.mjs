// Tests registration for every role, approval, district limits, private files, ID cards and
// passwords against the test database. Start the site first with: npm run dev:login
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { isFile, isShown, registrationForms } from "../src/lib/registration.ts";
import { publicRoles, roleLabels } from "../src/lib/roles.ts";
import { sendDecision } from "../worker/email.ts";
import { BASE, check, findAccount, finish, logIn, post, sql } from "./test-helpers.mjs";

const run = Date.now();
const emailOf = (key) => `${key}-${run}@example.test`;
const PASSWORD = "first password";
await sql`delete from attempts`;

const browser = await chromium.launch({ channel: "chrome", headless: true });
const problems = [];

async function openPage(options) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, ...options });
  page.setDefaultTimeout(15_000);
  page.on("pageerror", (error) => problems.push(error.message));
  return page;
}

/** A real photo, large enough that the page has to make it smaller. */
async function makePhoto() {
  const page = await openPage({ viewport: { width: 2400, height: 1800 } });
  await page.setContent("<body style='background:linear-gradient(red,blue);font-size:200px'>PHOTO");
  const buffer = await page.screenshot({ type: "png" });
  await page.close();
  return { name: "photo.png", mimeType: "image/png", buffer };
}
async function findAxeProblems(page) {
  await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  const { violations } = await page.evaluate(() => window.axe.run());
  return violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`);
}
const photo = await makePhoto();
const pdf = { name: "proof.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test document") };

const samples = {
  text: "Some text", textarea: "A longer answer", phone: "9876543210", email: "parent@example.test",
  date: "2000-01-31", year: "2015", pin: "781007", digits4: "12AB",
};

async function fillField(page, field, answers) {
  const input = page.locator(`[name="${field.name}"]`);
  const value = answers[field.name];
  if (field.kind === "checks") return input.first().check();
  if (field.kind === "select") return input.selectOption(value);
  if (field.kind === "image") return input.setInputFiles(photo);
  if (field.kind === "document") return input.setInputFiles(pdf);
  return input.fill(value);
}

/** Registers one person in the browser, answering every question that is shown. */
async function register(role, special = {}) {
  const answers = {};
  const fields = registrationForms[role].flatMap((section) => section.fields);
  for (const field of fields) answers[field.name] = special[field.name] ?? field.options?.[0] ?? samples[field.kind];
  if (fields.some(({ name }) => name === "district")) answers.district = special.district ?? "Kamrup";

  const page = await openPage(special.viewport && { viewport: special.viewport });
  await page.goto(`${BASE}/register`);
  await page.getByRole("main").getByRole("link", { name: roleLabels[role], exact: true }).click();
  await page.getByLabel("You agree to Accept").check();
  await page.getByRole("button", { name: "Accept", exact: true }).click();
  await page.locator("#fullName").fill(`Test ${role} ${run}`);
  await page.locator("#email").fill(emailOf(special.key ?? role));
  await page.locator("#password").fill(PASSWORD);
  for (const field of fields) if (isShown(field, answers)) await fillField(page, field, answers);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await page.getByText("Thank you. The association will check").waitFor();
  await page.close();
  return overflow;
}

const childDob = `${new Date().getFullYear() - 12}-01-01`;
const registrations = publicRoles.map(async (role) => {
  const overflow = await register(role, role === "archer" ? { viewport: { width: 360, height: 740 } } : {});
  check(`${role} registers in the browser`, overflow <= 0, `overflow ${overflow}`);
});
registrations.push(
  register("archer", { key: "child", dob: childDob, district: "Jorhat", hasNsrsId: "No", hasAaiId: "No" }).then(() => {
    check("a child registers with a guardian, in another district", true);
  }),
);
await Promise.all(registrations);

const findRow = async (key, role) => {
  const [row] = await sql`
    select user_roles.*, users.id as uid from user_roles join users on users.id = user_id
    where email = ${emailOf(key)} and role = ${role}`;
  return row;
};
const archer = await findRow("archer", "archer");
const child = await findRow("child", "archer");
check("answers are saved", archer.details.pin === "781007" && archer.details.district === "Kamrup");
check("an archer without sports IDs can register", child.details.hasNsrsId === "No" && !("nsrsId" in child.details));
// Told apart from every other answer, so the download can be checked.
const sportsIds = { nsrsId: `NSRS-${run}`, aaiId: `AAI-${run}` };
await sql`update user_roles set details = details || ${JSON.stringify(sportsIds)}::jsonb where id = ${archer.id}`;
check("the guardian is saved", child.details.guardianPhone === samples.phone);
const expectedFiles = registrationForms.archer.flatMap(({ fields }) => fields).filter(isFile);
check("all archer files are saved", Object.keys(archer.files).length === expectedFiles.length, Object.keys(archer.files).join());
check("large photos are made smaller", archer.files.photo.type === "image/jpeg", archer.files.photo.type);

// What a hostile visitor might send past the form.
async function sendForm(data, files = {}, cookie = "") {
  const form = new FormData();
  form.set("data", JSON.stringify(data));
  for (const [name, file] of Object.entries(files)) form.set(name, new File([file.buffer], file.name, { type: file.mimeType }));
  return fetch(`${BASE}/api/register`, { method: "POST", headers: { Origin: BASE, cookie }, body: form });
}
// A half-filled form is not lost without a question. Playwright answers that question with "leave".
for (const [name, leave] of [
  ["the arrow", (page) => page.getByRole("link", { name: "Go back" }).click()],
  ["the Back button", (page) => page.goBack()],
]) {
  const page = await openPage();
  const asked = [];
  page.on("dialog", (dialog) => {
    asked.push(dialog.type());
    return dialog.accept();
  });
  await page.goto(`${BASE}/register`);
  await page.getByRole("main").getByRole("link", { name: roleLabels.fan, exact: true }).click();
  await page.getByLabel("You agree to Accept").check();
  await page.getByRole("button", { name: "Accept", exact: true }).click();
  await page.locator("#fullName").pressSequentially("Half");
  await leave(page);
  await page.waitForURL("**/register");
  check(`${name} asks before a half-filled form is lost`, asked.join() === "beforeunload", asked.join());
  await page.close();
}

const fan = { fullName: "X", email: emailOf("x"), password: PASSWORD, role: "fan", dob: "2000-01-01", phone: "9876543210", state: "Assam", reason: "Fun", fatherName: "Y", identityType: "Passport", identityLast4: "12AB", hasConsent: true };
const fanFiles = { photo, identityFront: pdf, signature: photo };
check("nobody can register as admin", (await sendForm({ ...fan, role: "admin" })).status === 400);
check("consent is required", (await sendForm({ ...fan, hasConsent: false }, fanFiles)).status === 400);
const page404 = { name: "photo.jpg", mimeType: "image/jpeg", buffer: Buffer.from("<html><script>alert(1)</script>") };
check("a web page renamed to .jpg is refused", (await sendForm(fan, { ...fanFiles, photo: page404 })).status === 400);
check("archer without documents is refused", (await sendForm({ ...fan, ...archer.details, role: "archer" })).status === 400);
const takeover = await sendForm({ ...fan, email: emailOf("coach"), password: "attacker password" }, fanFiles);
check("registering a used email gives the same answer", takeover.status === 200, takeover.status);
check("and does not change its password", (await logIn(emailOf("coach"), "attacker password")).status === 401);
check("new people cannot log in before approval", (await logIn(emailOf("coach"), PASSWORD)).status === 403);

const admin = findAccount("admin");
const { cookie: adminCookie } = await logIn(admin.login, admin.password);
const plain = findAccount("coach");
const { cookie: memberCookie } = await logIn(plain.login, plain.password);
const fileOf = (row, name = "identityFront") => `${BASE}/api/member/file?id=${row.id}&name=${name}`;
const get = (url, cookie = "") => fetch(url, { headers: { cookie } });
const readVersion = (id) => get(`${BASE}/api/member?id=${id}`, adminCookie).then((r) => r.json()).then((r) => r.version);
/** Decides as someone who has the newest version on the screen, unless "body" says otherwise. */
async function decide(body, cookie) {
  return post("/api/members", { version: await readVersion(body.id), ...body }, { cookie });
}

check("visitors cannot open private files", (await get(fileOf(archer))).status === 401);
check("other members cannot open private files", (await get(fileOf(archer), memberCookie)).status === 404);
check("other members cannot read an application", (await get(`${BASE}/api/member?id=${archer.id}`, memberCookie)).status === 404);
check("other members cannot list people", (await get(`${BASE}/api/members`, memberCookie)).status === 403);
check("other members cannot approve", (await decide({ id: archer.id, decision: "active" }, memberCookie)).status === 403);
const opened = await get(fileOf(archer), adminCookie);
check("the admin can open the document", opened.status === 200 && (await opened.text()).startsWith("%PDF"), opened.status);
check("private files are never cached", opened.headers.get("cache-control") === "private, no-store");
check("unknown file names are refused", (await get(fileOf(archer, "constructor"), adminCookie)).status === 404);

// The admin works in the browser.
async function signIn(login, password) {
  const page = await openPage();
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email / Username").fill(login);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL("**/account");
  return page;
}
const adminPage = await signIn(admin.login, admin.password);

async function decideInBrowser(page, role, button, reason) {
  const name = `Test ${role} ${run}`;
  await page.getByLabel("Search members").fill(emailOf(role));
  // Two test archers share a name, so the row is found by its email.
  const row = page.getByRole("listitem").filter({ hasText: emailOf(role) });
  await row.getByRole("button", { name: `Open ${name}` }).click();
  await page.getByRole("button", { name: button, exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  const focusedLabel = await page.evaluate(() => document.activeElement.textContent);
  check(`cancelling ${button} for ${role} keeps the focus`, focusedLabel === button, focusedLabel);
  await page.getByRole("button", { name: button, exact: true }).click();
  if (reason) await page.getByLabel(/The person will see it/).fill(reason);
  await page.getByRole("button", { name: /^Yes, / }).click();
  await page.getByText(new RegExp(`${name} was`)).waitFor();
}
// The first screen counts what waits, and a tile opens the list of its role.
const fanTile = adminPage.getByRole("button", { name: /^Archery Fan/ });
await fanTile.getByText(/new request/).waitFor();
if (process.env.SHOTS) await adminPage.screenshot({ path: `${process.env.SHOTS}/admin-home.png`, fullPage: true });
check("the first screen passes the accessibility rules", (await findAxeProblems(adminPage)).length === 0, await findAxeProblems(adminPage));
await fanTile.click();
await adminPage.getByRole("heading", { name: "Archery Fan registrations" }).waitFor();
check("a tile opens the list of its role", (await adminPage.getByLabel("Role").inputValue()) === "fan");
await adminPage.getByRole("button", { name: "Members", exact: true }).click();
const readList = (query) => get(`${BASE}/api/members?${query}`, adminCookie).then((r) => r.json());
const recurve = await readList("status=latest&role=archer&category=Recurve&gender=Male");
const isFiltered = recurve.members.every(({ category, role }) => category === "Recurve" && role === "archer");
check("the list is filtered by gender and category", recurve.members.length > 0 && isFiltered);
check("a coach is found by an event", (await readList("status=latest&role=coach&category=Recurve")).total > 0);
const byId = await readList(`status=latest&search=${archer.id}`);
check("a registration is found by the number in the Health tab", byId.total === 1 && byId.members[0].id === archer.id, byId.total);
check("the wrong gender finds nobody", (await readList(`status=latest&gender=Female&search=${emailOf("archer")}`)).total === 0);
check("members cannot see the counts", (await get(`${BASE}/api/members/summary`, memberCookie)).status === 403);

for (const role of publicRoles.filter((name) => name !== "coach")) {
  await decideInBrowser(adminPage, role, "Approve");
}
const approved = await findRow("archer", "archer");
check("the admin approves in the browser", approved.status === "active");
check("approval gives a member ID", /^AAA-\d{5}$/.test(approved.member_id), approved.member_id);

const listed = JSON.stringify(await get(`${BASE}/api/public-members`).then((r) => r.json()));
check("approved archers are in the public list", listed.includes(approved.member_id));
check("the public list can be filtered by gender", /"gender":"(Male|Female|Other)"/.test(listed));
check("the public list has no private details", !/@|9876543210|2000-01-31/.test(listed));
await decide({ id: child.id, decision: "active" }, adminCookie);
const relisted = await get(`${BASE}/api/public-members`).then((r) => r.json());
const [{ member_id: childId }] = await sql`select member_id from user_roles where id = ${child.id}`;
check("children are not in the public list", Boolean(childId) && !JSON.stringify(relisted).includes(childId));

await decideInBrowser(adminPage, "coach", "Send back for correction", "Certificate is not readable");
const refused = await logIn(emailOf("coach"), PASSWORD);
check("a rejected person sees the reason", refused.status === 403 && refused.message.includes("not readable"), refused.message);
const thief = await sendForm({ ...fan, email: emailOf("coach"), password: "attacker password" }, fanFiles);
check("a stranger cannot take over a rejected account", thief.status === 200 && !(await findRow("coach", "fan")));
const stillOwner = await logIn(emailOf("coach"), PASSWORD);
check("the rejected person keeps their password", stillOwner.status === 403, stillOwner.status);
const sentBackCoach = await findRow("coach", "coach");
const oldFile = sentBackCoach.files.photo.key;
const oldVersion = await readVersion(sentBackCoach.id);
/** The email that a decision really sends, for a person whose second role has this status. */
async function readDecisionEmail(otherStatus) {
  await sql`delete from user_roles where user_id = ${sentBackCoach.uid} and role = 'fan'`;
  if (otherStatus) {
    await sql`insert into user_roles (user_id, role, status) values (${sentBackCoach.uid}, 'fan', ${otherStatus})`;
  }
  const sent = [];
  const waiting = [];
  const env = { DATABASE_URL: process.env.DATABASE_URL, EMAIL: { send: async (message) => sent.push(message) } };
  sendDecision(sql, env, { waitUntil: (work) => waiting.push(work) }, sentBackCoach.id, "rejected");
  await Promise.all(waiting);
  return sent[0];
}
const alone = await readDecisionEmail(null);
check("a rejected person is sent back to the form", alone.to === emailOf("coach") && alone.text.includes("/register/coach"), alone.text);
check("so is one whose roles were all rejected", (await readDecisionEmail("rejected")).text.includes("/register/coach"));
for (const [status, words] of [["active", "/login"], ["pending", "still being checked"], ["suspended", "suspended"]]) {
  const { text } = await readDecisionEmail(status);
  check(`with another role ${status}, the email does not lead to a form that saves nothing`, text.includes(words) && !text.includes("/register"), text);
}
await sql`delete from user_roles where user_id = ${sentBackCoach.uid} and role = 'fan'`;
await sql`update users set full_name = 'Wrong name' where id = ${sentBackCoach.uid}`;
await register("coach");
const renewed = await findRow("coach", "coach");
const [{ full_name: renewedName }] = await sql`select full_name from users where id = ${renewed.uid}`;
check("the new form also corrects the name", renewedName === `Test coach ${run}`, renewedName);
const blind = await decide({ id: renewed.id, decision: "active", version: oldVersion }, adminCookie);
check("an old screen cannot approve a newer application", blind.status === 409 && (await findRow("coach", "coach")).status === "pending");
check("a rejected person can register again", renewed.status === "pending" && renewed.files.photo.key !== oldFile);
const noReason = await decide({ id: renewed.id, decision: "rejected" }, adminCookie);
check("rejecting needs a reason", noReason.status === 400, noReason.status);

// A district officer.
await adminPage.getByRole("button", { name: "Districts", exact: true }).click();
await adminPage.getByLabel("Officer's name").fill(`Officer ${run}`);
await adminPage.getByLabel("Officer's email").fill(emailOf("officer"));
await adminPage.getByLabel("District", { exact: true }).selectOption("Kamrup");
await adminPage.getByRole("button", { name: "Create login" }).click();
const officerPassword = await adminPage.locator("code").innerText();
const { cookie: officerCookie } = await logIn(emailOf("officer"), officerPassword);
const officerCounts = await get(`${BASE}/api/members/summary`, officerCookie).then((r) => r.json());
const [{ count: ownArchers }] = await sql`
  select count(*)::int from user_roles join district_associations on district_associations.id = district_association_id
  where role = 'archer' and status = 'active' and name = 'Kamrup'`;
const countedArchers = officerCounts.roles.find(({ role }) => role === "archer").approved;
check("an officer counts only their district", countedArchers === ownArchers, `${countedArchers} and ${ownArchers}`);
const seen = await get(`${BASE}/api/members?status=pending`, officerCookie).then((r) => r.json());
check("an officer sees only their district", seen.members.length > 0 && seen.members.every(({ district }) => district === "Kamrup"));
check("an officer cannot open another district's person", (await get(`${BASE}/api/member?id=${child.id}`, officerCookie)).status === 404);
check("nor their files", (await get(fileOf(child), officerCookie)).status === 404);
const executive = await findRow("executive_member", "executive_member");
check("only admins see executive members", (await get(`${BASE}/api/member?id=${executive.id}`, officerCookie)).status === 404);
const countPost = (post) => readList(`status=active&role=executive_member&category=${post}&search=${emailOf("executive_member")}`);
const [presidents, treasurers] = [await countPost("President"), await countPost("Treasurer")];
check("executive members can be filtered by post", presidents.total === 1 && treasurers.total === 0);
const outside = await decide({ id: child.id, decision: "active" }, officerCookie);
check("nor approve them", outside.status === 409, outside.status);
const inside = await decide({ id: renewed.id, decision: "active" }, officerCookie);
check("an officer approves their own district", inside.status === 200, inside.status);
// A suspension by an admin stays until an admin ends it. An officer may end one made by officers.
await decide({ id: renewed.id, decision: "suspended" }, adminCookie);
const undone = await decide({ id: renewed.id, decision: "active" }, officerCookie);
const sentBack = await decide({ id: renewed.id, decision: "rejected", reason: "X" }, officerCookie);
check("an officer cannot end an admin's suspension", undone.status === 409 && sentBack.status === 409, undone.status);
await sql`insert into user_roles (user_id, role, status, reject_reason) values (${renewed.user_id}, 'fan', 'rejected', 'Blurred')`;
const mixed = await logIn(emailOf("coach"), PASSWORD);
check("a suspended person is not told to register again", mixed.status === 403 && mixed.message.includes("contact the association"), mixed.message);
await sql`delete from user_roles where user_id = ${renewed.user_id} and role = 'fan'`;
await decide({ id: renewed.id, decision: "active" }, adminCookie);
await decide({ id: renewed.id, decision: "suspended" }, officerCookie);
const ended = await decide({ id: renewed.id, decision: "active" }, officerCookie);
check("an officer can end their own suspension", ended.status === 200, ended.status);
// The archer of this escort is from Jorhat.
const visiting = await findRow("escort_attendant", "escort_attendant");
await sql`update user_roles set details = details || ${JSON.stringify({ archerMemberId: childId })}::jsonb where id = ${visiting.id}`;
const readVisiting = (cookie) => get(`${BASE}/api/member?id=${visiting.id}`, cookie).then((r) => r.json());
const [officerView, adminView] = [await readVisiting(officerCookie), await readVisiting(adminCookie)];
check("an officer does not get the name of another district's archer", officerView.archerName === null && officerView.isArcherElsewhere === true, officerView);
check("the admin does", adminView.archerName === `Test archer ${run}` && adminView.isArcherElsewhere === false, adminView);
check("an officer cannot create officers", (await post("/api/districts", {}, { cookie: officerCookie })).status === 403);
check("an officer cannot reset passwords", (await post("/api/member/password", { userId: child.uid }, { cookie: officerCookie })).status === 403);

// Downloading the member list. It must follow the same limits as the list on the page.
const download = (filter, cookie) => post("/api/members/download", filter, { cookie });
const officerList = await download({ status: "active" }, officerCookie).then((r) => r.json());
const hasRenewed = officerList.members.some(({ email }) => email === emailOf("coach"));
const isOwnDistrict = officerList.members.every(({ district }) => district === "Kamrup");
check("an officer downloads only their district", hasRenewed && isOwnDistrict, officerList.members.length);
const childList = await download({ status: "active", search: emailOf("child") }, adminCookie).then((r) => r.json());
const [childRow] = childList.members;
check("the admin downloads other districts, with the guardian", childList.members.length === 1 && childRow.guardianPhone === samples.phone);
check("the download has no identity number", !JSON.stringify(childList).includes(samples.digits4));
check("members cannot download the list", (await download({}, memberCookie)).status === 403);
check("visitors cannot download the list", (await download({}, "")).status === 401);
check("an unknown status is refused", (await download({ status: "x" }, adminCookie)).status === 400);

await adminPage.getByRole("button", { name: "Members", exact: true }).click();
await adminPage.getByRole("button", { name: "Districts", exact: true }).click();
await adminPage.getByRole("button", { name: `Suspend Officer ${run}` }).click();
await adminPage.getByRole("button", { name: "Yes, suspend" }).click();
await adminPage.getByRole("button", { name: `Activate again Officer ${run}` }).waitFor();
check("a suspended officer is locked out at once", (await get(`${BASE}/api/members`, officerCookie)).status === 401);

// Admins add, remove and help each other. Every change needs the admin's own password.
const ownPassword = findAccount("admin").password;
const sendAdmin = (path, body, cookie = adminCookie) => post(`/api/admins${path}`, body, { cookie });
const newAdmin = { fullName: `Second admin ${run}`, email: emailOf("admin2") };
check("members cannot add admins", (await sendAdmin("", { ...newAdmin, current: PASSWORD }, memberCookie)).status === 403);
check("visitors cannot add admins", (await sendAdmin("", newAdmin, "")).status === 401);
check("adding an admin needs the own password", (await sendAdmin("", { ...newAdmin, current: "wrong" })).status === 400);
const taken = await sendAdmin("", { ...newAdmin, email: emailOf("child"), current: ownPassword });
check("an existing account does not become an admin", taken.status === 409, taken.status);

await adminPage.getByRole("button", { name: "Admins", exact: true }).click();
await adminPage.getByLabel("Admin's name").fill(newAdmin.fullName);
await adminPage.getByLabel("Admin's email").fill(newAdmin.email);
await adminPage.getByLabel("Your own password").fill(ownPassword);
await adminPage.getByRole("button", { name: "Add admin" }).click();
const secondPassword = await adminPage.locator("code").innerText();
const { cookie: secondCookie } = await logIn(newAdmin.email, secondPassword);
const { admins } = await get(`${BASE}/api/admins`, secondCookie).then((r) => r.json());
const firstAdmin = admins.find(({ email }) => email === "admin@example.test");
const secondAdmin = admins.find(({ isYou }) => isYou);
check("a new admin can log in and see the admins", secondAdmin?.email === newAdmin.email && Boolean(firstAdmin));
const adminAxe = await findAxeProblems(adminPage);
check("the admins tab is accessible", adminAxe.length === 0, adminAxe.join());
if (process.env.SHOTS) {
  await adminPage.getByRole("button", { name: `Remove access of ${newAdmin.fullName}` }).click();
  await adminPage.screenshot({ path: `${process.env.SHOTS}/admins.png`, fullPage: true });
  await adminPage.setViewportSize({ width: 375, height: 800 });
  await adminPage.screenshot({ path: `${process.env.SHOTS}/admins-phone.png`, fullPage: true });
  await adminPage.setViewportSize({ width: 1280, height: 900 });
  await adminPage.getByRole("button", { name: "Cancel", exact: true }).click();
}

const ownLogin = { userId: firstAdmin.id, current: ownPassword };
const ownRemoval = await sendAdmin("/access", { ...ownLogin, status: "suspended" });
check("admins cannot remove themselves", ownRemoval.status === 409, ownRemoval.status);
check("nor reset their own password here", (await sendAdmin("/password", ownLogin)).status === 409);
const memberReset = await sendAdmin("/password", { userId: child.uid, current: ownPassword });
check("the admin reset works only on admins", memberReset.status === 409, memberReset.status);

// Both at the same moment. One of them has to stay.
const removals = await Promise.all([
  sendAdmin("/access", { userId: secondAdmin.id, status: "suspended", current: ownPassword }),
  sendAdmin("/access", { userId: firstAdmin.id, status: "suspended", current: secondPassword }, secondCookie),
]);
const readActive = () => sql`
  select user_id from user_roles
  where role = 'admin' and status = 'active' and user_id in (${firstAdmin.id}, ${secondAdmin.id})`;
const stillActive = await readActive();
// Always set back, because the other checks need the test admin.
await sql`update user_roles set status = 'active' where role = 'admin' and user_id in (${firstAdmin.id}, ${secondAdmin.id})`;
const removalCodes = removals.map(({ status }) => status).join();
check("two admins cannot remove each other", stillActive.length === 1, `${stillActive.length} left, ${removalCodes}`);

const resetBox = adminPage.getByRole("form", { name: `Reset password of ${newAdmin.fullName}` });
await adminPage.getByRole("button", { name: `Reset password of ${newAdmin.fullName}` }).click();
await resetBox.getByLabel("Your own password").fill("wrong");
await resetBox.getByRole("button", { name: "Yes, reset" }).click();
await adminPage.getByText("Your current password is incorrect.").waitFor();
await resetBox.getByLabel("Your own password").fill(ownPassword);
await resetBox.getByRole("button", { name: "Yes, reset" }).click();
const resetAdminPassword = await adminPage.locator("code").innerText();
check("a reset signs the other admin out", (await get(`${BASE}/api/admins`, secondCookie)).status === 401);
const { cookie: resetCookie } = await logIn(newAdmin.email, resetAdminPassword);
check("the new admin password works", (await get(`${BASE}/api/admins`, resetCookie)).status === 200);

const removeBox = adminPage.getByRole("form", { name: `Remove access of ${newAdmin.fullName}` });
await adminPage.getByRole("button", { name: `Remove access of ${newAdmin.fullName}` }).click();
await removeBox.getByLabel("Your own password").fill(ownPassword);
await removeBox.getByRole("button", { name: "Yes, remove" }).click();
await adminPage.getByRole("button", { name: `Give access back to ${newAdmin.fullName}` }).waitFor();
check("a removed admin is locked out at once", (await get(`${BASE}/api/members`, resetCookie)).status === 401);

// The escort's card names the archer, but only once the association approved the escort.
const escort = await findRow("escort_attendant", "escort_attendant");
await sql`
  update user_roles set status = 'pending', details = details || ${JSON.stringify({ archerMemberId: approved.member_id })}::jsonb
  where id = ${escort.id}`;
// A second role lets the escort log in while this one still waits.
await sql`insert into user_roles (user_id, role, status) values (${escort.uid}, 'fan', 'active')`;
const { cookie: escortCookie } = await logIn(emailOf("escort_attendant"), PASSWORD);
const readArcherName = (cookie) => get(`${BASE}/api/member?id=${escort.id}`, cookie).then((r) => r.json()).then((r) => r.archerName);
check("an escort's archer is not named before approval", (await readArcherName(escortCookie)) === null);
check("whoever approves the escort sees the archer", (await readArcherName(adminCookie)) === `Test archer ${run}`);
await decide({ id: escort.id, decision: "active" }, adminCookie);
check("the escort sees the archer after approval", (await readArcherName(escortCookie)) === `Test archer ${run}`);

// A suspended officer who is also a member, and an officer who is one.
await sql`
  insert into user_roles (user_id, role, status, district_association_id)
  select ${escort.uid}, 'district_association', 'suspended', id from district_associations where name = 'Kamrup'`;
const mixedPage = await signIn(emailOf("escort_attendant"), PASSWORD);
await mixedPage.getByRole("article", { name: "ID card" }).waitFor();
const choices = await mixedPage.getByLabel("Your role").locator("option").allInnerTexts();
check("a suspended officer role cannot be opened as a membership", choices.length === 2 && !choices.join().includes("District"), choices.join());
await sql`update user_roles set status = 'active' where user_id = ${escort.uid} and role = 'district_association'`;
await mixedPage.reload();
await mixedPage.getByRole("button", { name: "My membership", exact: true }).click();
await mixedPage.getByRole("article", { name: "ID card" }).waitFor();
check("an officer who is a member finds the ID card in a tab", true);
await mixedPage.close();

// The member's own page, ID card and password.
const memberPage = await signIn(emailOf("archer"), PASSWORD);
const shoot = (name) => process.env.SHOTS && memberPage.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
const card = memberPage.getByRole("article", { name: "ID card" });
await card.getByText(approved.member_id).waitFor();
const isPhotoShown = await card.getByAltText(`Test archer ${run}`).evaluate((image) => image.decode().then(() => image.naturalWidth > 0));
check("the ID card shows the number and photo after login", isPhotoShown);
check("the ID card has no phone, email or address of the member", !/9876543210|@example|781007$/m.test((await card.innerText()).replace("781007", "")));
check("a member sees their details", await memberPage.getByText("Mother's name").isVisible());
for (const tab of ["Personal Details", "Registration Form - Archer", "Tournaments", "Overview", "Settings"]) {
  await memberPage.getByRole("button", { name: tab, exact: true }).click();
  await memberPage.waitForLoadState("networkidle");
  const found = await findAxeProblems(memberPage);
  check(`${tab} passes the accessibility rules`, found.length === 0, found);
  await memberPage.setViewportSize({ width: 360, height: 740 });
  const memberOverflow = await memberPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(`${tab} fits a phone`, memberOverflow <= 0, memberOverflow);
  await memberPage.setViewportSize({ width: 1280, height: 900 });
  await shoot(tab);
}
await memberPage.getByRole("button", { name: "Registration Form - Archer" }).click();
const record = await memberPage.locator("body").innerText();
check("the registration form names documents without their address", record.includes("Uploaded") && !record.includes("/api/"));
await memberPage.getByRole("button", { name: "Personal Details" }).click();

const countPages = async () => (await memberPage.pdf({ format: "A4" })).toString("latin1").match(/\/Type \/Page\b/g).length;
await memberPage.getByRole("button", { name: "Download ID Card" }).click();
await memberPage.getByRole("button", { name: "Download", exact: true }).waitFor();
check("the ID card prints on two pages", (await countPages()) === 2);
await memberPage.keyboard.press("Escape");
await memberPage.getByRole("button", { name: "Download", exact: true }).waitFor({ state: "hidden" });
const focused = await memberPage.evaluate(() => document.activeElement.textContent);
check("closing the preview gives the focus back", focused === "Download ID Card", focused);

// Archers change their own photo and category at once. Their entries keep the old category.
const [open] = await sql`
  insert into tournaments (name, level, venue, start_date, end_date, entry_deadline, categories, max_archers)
  values (${`Open ${run}`}, 'State', 'X', '2099-01-02', '2099-01-02', '2099-01-01', array['Recurve'], 9) returning id`;
await post("/api/entries", { tournamentId: open.id, memberId: archer.id }, { cookie: adminCookie });
await memberPage.getByRole("button", { name: "Edit Photo & Category" }).click();
await shoot("edit-own");
await memberPage.getByLabel("Playing category").selectOption("Compound");
await memberPage.locator('[name="photo"]').setInputFiles({ ...photo, name: "new.png" });
await memberPage.getByRole("button", { name: "Save changes" }).click();
await memberPage.getByText("Your changes are saved.").waitFor();
await card.getByText("Compound").waitFor();
const changedOwn = await findRow("archer", "archer");
check("an archer changes their own category at once", changedOwn.details.playingCategory === "Compound" && changedOwn.status === "active");
check("only the photo is replaced", changedOwn.files.photo.key !== approved.files.photo.key && changedOwn.files.signature.key === approved.files.signature.key);
const [entry] = await sql`select category from entries where tournament_id = ${open.id}`;
check("an entry keeps the category it was made for", entry?.category === "Recurve", entry?.category);
await sql`delete from entries where tournament_id = ${open.id}`;
await sql`delete from tournaments where id = ${open.id}`;
/** A file is gone when a record that still points to it cannot be opened. */
async function isFileGone(file) {
  await sql`update user_roles set files = files || ${JSON.stringify({ resume: file })}::jsonb where id = ${child.id}`;
  const { status } = await get(fileOf(child, "resume"), adminCookie);
  await sql`update user_roles set files = files - 'resume' where id = ${child.id}`;
  return status === 404;
}
check("the replaced photo is deleted from storage", await isFileGone(approved.files.photo));
check("the kept signature is not", !(await isFileGone(approved.files.signature)));

const archerCookie = (await logIn(emailOf("archer"), PASSWORD)).cookie;
async function editOwn(data, cookie, files = {}) {
  const form = new FormData();
  form.set("data", JSON.stringify(data));
  for (const [name, file] of Object.entries(files)) form.set(name, new File([file.buffer], file.name));
  return (await fetch(`${BASE}/api/member/own`, { method: "POST", headers: { Origin: BASE, cookie }, body: form })).status;
}
const ownChange = { id: archer.id, playingCategory: "Recurve" };
check("a member cannot change someone else's photo", (await editOwn(ownChange, memberCookie, { photo })) === 404);
check("an admin cannot use this way either", (await editOwn(ownChange, adminCookie, { photo })) === 404);
check("visitors cannot change a photo", (await editOwn(ownChange, "", { photo })) === 401);
check("a PDF is not a photo", (await editOwn(ownChange, archerCookie, { photo: pdf })) === 400);
check("an unknown category is refused", (await editOwn({ ...ownChange, playingCategory: "Golf" }, archerCookie)) === 400);
await sql`update user_roles set status = 'suspended' where id = ${archer.id}`;
await sql`insert into user_roles (user_id, role, status) values (${archer.user_id}, 'escort_attendant', 'active')`;
check("a suspended archer cannot change the photo", (await editOwn(ownChange, archerCookie, { photo })) === 404);
await sql`delete from user_roles where user_id = ${archer.user_id} and role = 'escort_attendant'`;
await sql`update user_roles set status = 'active' where id = ${archer.id}`;
check("refused changes save nothing", (await findRow("archer", "archer")).files.photo.key === changedOwn.files.photo.key);
const publicNow = await get(`${BASE}/api/public-members`).then((r) => r.json());
const publicArcher = publicNow.archer.find(({ memberId }) => memberId === approved.member_id);
check("the public list shows the new category", publicArcher.category === "Compound");

// Visitors see cards first, and their choice stays while they search and change filters.
const publicPage = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await publicPage.goto(`${BASE}/registered-archers`);
const publicSearch = publicPage.getByLabel("Search registered archers");
await publicSearch.fill(approved.member_id);
const cardText = await publicPage.getByRole("listitem").filter({ hasText: approved.member_id }).innerText();
check("a public card shows all five facts", /Compound\s+Male\s+Test archer[^]*AAA-[^]*Kamrup/.test(cardText), cardText);
const publicCardProblems = await findAxeProblems(publicPage);
check("the cards pass the accessibility rules", publicCardProblems.length === 0, publicCardProblems);
await publicPage.getByRole("button", { name: "Table" }).click();
await publicPage.getByRole("row", { name: new RegExp(approved.member_id) }).waitFor();
await publicSearch.fill("Kamrup");
check("the table stays while searching", await publicPage.getByRole("table").isVisible());
await publicSearch.fill(`child-${run}`);
await publicPage.getByText("0 found", { exact: true }).waitFor();
await publicPage.close();

// Another role starts with what is known, and gets its own copies of the files.
check("visitors cannot read what is known", (await get(`${BASE}/api/known?role=coach`)).status === 401);
await memberPage.locator("summary", { hasText: "Select New Role" }).click();
const newRoles = await memberPage.locator("details").getByRole("link").allInnerTexts();
check("the menu lists only new roles", newRoles.length === publicRoles.length - 1 && !newRoles.includes("Archer"), newRoles.join());
await memberPage.locator("details").getByRole("link", { name: "Coach" }).click();
await memberPage.getByLabel("You agree to Accept").check();
await memberPage.getByRole("button", { name: "Accept", exact: true }).click();
const readBox = (name) => memberPage.locator(`[name="${name}"]`).inputValue();
const filledIn = [await readBox("dob"), await readBox("phone"), await readBox("district"), await readBox("identityLast4")];
check("the form is filled in with what is known", filledIn.join() === "2000-01-31,9876543210,Kamrup,12AB", filledIn.join());
await shoot("add-coach");
const coachFields = registrationForms.coach.flatMap(({ fields }) => fields);
const coachAnswers = { ...archer.details };
for (const field of coachFields) {
  const isKnown = archer.details[field.name] !== undefined;
  if (isFile(field) || field.isOptional || isKnown || !isShown(field, coachAnswers)) continue;
  coachAnswers[field.name] = field.options?.[0] ?? samples[field.kind];
  await fillField(memberPage, field, coachAnswers);
}
await memberPage.getByRole("button", { name: "Submit", exact: true }).click();
await memberPage.getByText("Thank you. The association will check").waitFor();
const addedCoach = await findRow("archer", "coach");
const sameNames = ["photo", "signature", "identityFront", "identityBack"];
check("saved files are used again", sameNames.every((name) => addedCoach.files[name]), Object.keys(addedCoach.files).join());
const isCopied = sameNames.every((name) => addedCoach.files[name].key !== changedOwn.files[name].key);
check("the new role has its own copies", isCopied);
await memberPage.goto(`${BASE}/register/coach?add-role`);
await memberPage.getByText("You already registered for this role.").waitFor();
check("a waiting member is told so instead of seeing the form", (await memberPage.locator("form").count()) === 0);
await sql`update user_roles set status = 'rejected', reject_reason = 'Old certificate' where id = ${addedCoach.id}`;
await memberPage.reload();
await memberPage.getByText("Please correct: Old certificate").waitFor();
check("a rejected role opens with its own answers", (await readBox("certificateType")) === addedCoach.details.certificateType);
await post("/api/member/delete", { id: addedCoach.id }, { cookie: adminCookie });
const isDeleted = !(await findRow("archer", "coach")) && (await isFileGone(addedCoach.files.photo));
const stillThere = await Promise.all(sameNames.map((name) => get(fileOf(archer, name), adminCookie)));
check("deleting one role leaves the files of the other", isDeleted && stillThere.every(({ status }) => status === 200));

const other = await get(`${BASE}/api/member?id=${renewed.id}`, (await logIn(emailOf("archer"), PASSWORD)).cookie);
check("a member cannot open someone else's card", other.status === 404, other.status);

await memberPage.goto(`${BASE}/account`);
await memberPage.getByRole("button", { name: "Settings" }).click();
await memberPage.getByLabel("Current password").fill(PASSWORD);
await memberPage.getByLabel(/^New password/).fill("second password");
await memberPage.getByRole("button", { name: "Change password" }).click();
await memberPage.getByText("Your password is changed").waitFor();
check("the old password stops working", (await logIn(emailOf("archer"), PASSWORD)).status === 401);
check("the new password works", (await logIn(emailOf("archer"), "second password")).status === 200);

await memberPage.goto(`${BASE}/register?add-role`);
await memberPage.getByText("You are adding a role").waitFor();
const correction = { id: archer.id, decision: "rejected", reason: "New district" };
const third = await decide(correction, adminCookie);
check("an approved member can be sent back for correction", third.status === 200, third.status);
await decide({ id: archer.id, decision: "active" }, adminCookie);
check("a sent back member is not approved without a new form", (await findRow("archer", "archer")).status === "rejected");
await sql`update user_roles set status = 'active' where id = ${archer.id}`;
const ownCookie = (await memberPage.context().cookies()).map(({ name, value }) => `${name}=${value}`).join("; ");
const otherDate = await sendForm({ ...fan, isAddingRole: true }, fanFiles, ownCookie);
check("a second role cannot have another birth date", otherDate.status === 400 && !(await findRow("archer", "fan")), otherDate.status);
const second = await sendForm({ ...fan, dob: samples.date, isAddingRole: true }, fanFiles, ownCookie);
check("a member can add a second role", second.status === 200 && Boolean(await findRow("archer", "fan")), second.status);

await memberPage.goto(`${BASE}/account`);
await memberPage.getByText("Archery Fan: Waiting for approval").waitFor();
await sql`update user_roles set status = 'rejected', reject_reason = 'Blurred photo' where user_id = ${archer.user_id} and role = 'fan'`;
await memberPage.reload();
await memberPage.getByText("Reason: Blurred photo").waitFor();
const correctLink = memberPage.getByRole("link", { name: "Register again" });
check("a member sees why a second role was sent back", (await correctLink.getAttribute("href")).startsWith("/register"));

const reset = await post("/api/member/password", { userId: archer.user_id }, { cookie: adminCookie }).then((r) => r.json());
check("the admin can reset a member's password", (await logIn(emailOf("archer"), reset.password)).status === 200);
await memberPage.goto(`${BASE}/account`);
check("a reset signs the person out everywhere", memberPage.url().endsWith("/login"), memberPage.url());
const [{ id: adminId }] = await sql`select id from users where email = ${admin.login}`;
check("an admin's password cannot be reset here", (await post("/api/member/password", { userId: adminId }, { cookie: adminCookie })).status === 400);

// An admin corrects a registration in the browser, documents included.
await adminPage.getByRole("button", { name: "Members", exact: true }).click();
await adminPage.getByRole("button", { name: "Affiliated", exact: true }).click();
await adminPage.getByLabel("Search members").fill(emailOf("archer"));
// Exact, because the list before this search may have 11 or 41 people.
await adminPage.getByText("1 found", { exact: true }).waitFor();
const [file] = await Promise.all([
  adminPage.waitForEvent("download"),
  adminPage.getByRole("button", { name: "Download list" }).click(),
]);
const fileName = file.suggestedFilename();
check("the file name says the list and the day", /^Member list \d{4}-\d\d-\d\d\.csv$/.test(fileName), fileName);
const lines = readFileSync(await file.path(), "utf8").trim().split("\r\n");
const isArcherSaved = lines.some((line) => line.includes(approved.member_id) && line.includes(samples.phone));
check("the downloaded file has the people on the list", lines.length === 2 && isArcherSaved, lines.join(" / "));
const [heads, cells] = lines.map((line) => line.replace("\uFEFF", "").slice(1, -1).split('","'));
const readCell = (head) => cells[heads.indexOf(head)];
const hasSportsIds = readCell("NSRS ID") === sportsIds.nsrsId && readCell("AAI ID") === sportsIds.aaiId;
check("the file has the NSRS and AAI ID in their columns", hasSportsIds && readCell("Date of birth") === samples.date);
check("the file has the father's name", readCell("Father's name") === samples.text);
await adminPage.getByRole("button", { name: `Open Test archer ${run}` }).first().click();
await adminPage.getByText("Mother's name").first().waitFor();
// Someone changes the person meanwhile. Opened again, the old answers must not appear, even on a slow line.
await adminPage.getByRole("button", { name: `Close Test archer ${run}` }).click();
await sql`update user_roles set details = details || '{"landmark":"New landmark"}'::jsonb where id = ${archer.id}`;
await adminPage.route(/\/api\/member\?/, async (route) => {
  await new Promise((resolve) => setTimeout(resolve, 1000));
  await route.continue();
});
await adminPage.getByRole("button", { name: `Open Test archer ${run}` }).first().click();
await adminPage.getByText("Mother's name").first().waitFor();
check("a member opened again is loaded fresh", await adminPage.getByText("New landmark").isVisible());
await adminPage.getByRole("button", { name: "Download Full Profile" }).click();
const profileText = await adminPage.getByRole("region", { name: "Preview" }).innerText();
const profileFacts = [`Test archer ${run}`, "31 Jan 2000", approved.member_id, sportsIds.nsrsId, sportsIds.aaiId];
check("the office can download a member's full profile", profileFacts.every((fact) => profileText.includes(fact)), profileText);
await adminPage.getByRole("button", { name: "Close", exact: true }).click();
await adminPage.unroute(/\/api\/member\?/);
if (process.env.SHOTS) {
  await adminPage.waitForTimeout(1500);
  await adminPage.screenshot({ path: `${process.env.SHOTS}/members.png`, fullPage: true });
}
await adminPage.getByRole("button", { name: /^Change details/ }).first().click();
const editForm = adminPage.getByRole("form", { name: `Change Test archer ${run}` });
if (process.env.SHOTS) await adminPage.screenshot({ path: `${process.env.SHOTS}/edit.png`, fullPage: true });
const unchanged = await findRow("archer", "archer");
await editForm.locator('[name="fullName"]').fill(`Corrected archer ${run}`);
await editForm.locator('[name="motherName"]').fill("Corrected mother");
await editForm.locator('[name="district"]').selectOption("Jorhat");
await editForm.locator('[name="hasPassport"]').selectOption("No");
await editForm.locator('[name="signature"]').setInputFiles({ ...photo, name: "new.png" });
await editForm.getByRole("button", { name: "Save changes" }).click();
await adminPage.getByText("were changed.").waitFor();
const corrected = await findRow("archer", "archer");
check("an admin changes a member's answers", corrected.details.motherName === "Corrected mother" && corrected.details.pin === "781007");
check("the change keeps the consent, status and number", corrected.details.consentAt === unchanged.details.consentAt && corrected.status === "active" && corrected.member_id === unchanged.member_id);
check("the district changes with the answer", corrected.district_association_id === child.district_association_id);
check("only the chosen document is replaced", corrected.files.signature.key !== unchanged.files.signature.key && corrected.files.photo.key === unchanged.files.photo.key);
check("a document that no longer applies is removed", Boolean(unchanged.files.passport) && !corrected.files.passport);
const republished = await get(`${BASE}/api/public-members`).then((r) => r.text());
check("the public list shows the corrected name", republished.includes(`Corrected archer ${run}`));

function sendEdit(data, cookie = adminCookie) {
  const form = new FormData();
  form.set("data", JSON.stringify(data));
  return fetch(`${BASE}/api/member`, { method: "POST", headers: { Origin: BASE, cookie }, body: form });
}
const edit = async (data, cookie) => (await sendEdit(data, cookie)).status;
const { details } = await get(`${BASE}/api/member?id=${archer.id}`, adminCookie).then((r) => r.json());
const beforeChange = { seenDetails: JSON.stringify(details), seenName: `Corrected archer ${run}`, seenEmail: emailOf("archer") };
const change = { ...details, ...beforeChange, id: archer.id, fullName: beforeChange.seenName, email: beforeChange.seenEmail };
check("nor bring back an old name or email", (await edit({ ...change, seenName: `Test archer ${run}` })) === 409
  && (await edit({ ...change, seenEmail: "old@example.test" })) === 409);
check("an old form cannot overwrite a newer change", (await edit({ ...change, seenDetails: JSON.stringify(unchanged.details) })) === 409);
check("an email in use is refused", (await edit({ ...change, email: emailOf("child") })) === 409);
check("wrong answers are refused", (await edit({ ...change, pin: "12" })) === 400);
check("members cannot change registrations", (await edit(change, memberCookie)) === 403);
check("officers cannot change registrations", (await edit(change, officerCookie)) !== 200);
check("visitors cannot change registrations", (await edit(change, "")) === 401);
check("a refused change saves nothing", (await findRow("archer", "archer")).details.pin === "781007");

// The same wrong birth date in two registrations. Correcting one must hide the child everywhere.
await sql`update user_roles set details = details || '{"dob":"2000-01-31"}'::jsonb where id = ${child.id}`;
const [childCoach] = await sql`
  insert into user_roles (user_id, role, status, member_id, details)
  values (${child.uid}, 'coach', 'active', ${`T-${run}`}, '{"dob":"2000-01-31"}'::jsonb) returning id`;
const wrongChild = await get(`${BASE}/api/member?id=${child.id}`, adminCookie).then((r) => r.json());
const seenChild = { seenDetails: JSON.stringify(wrongChild.details), seenName: wrongChild.fullName, seenEmail: wrongChild.email };
const childChange = { ...wrongChild.details, ...seenChild, id: child.id, fullName: wrongChild.fullName, email: wrongChild.email };
const isNamed = async () => (await get(`${BASE}/api/public-members`).then((r) => r.text())).includes(`T-${run}`);
/** Any decision writes the public list again. */
async function publishAgain() {
  await decide({ id: childCoach.id, decision: "suspended" }, adminCookie);
  await decide({ id: childCoach.id, decision: "active" }, adminCookie);
}
await publishAgain();
check("with an adult date in both, the coach is public", await isNamed());
const isDateCorrected = (await edit({ ...childChange, dob: childDob })) === 200;
const [{ dob: coachDob }] = await sql`select details->>'dob' as dob from user_roles where id = ${childCoach.id}`;
check("a corrected birth date is corrected in every role", isDateCorrected && coachDob === childDob, coachDob);
check("and the child leaves the public list", !(await isNamed()));
await sql`update user_roles set details = details || '{"dob":"2000-01-31"}'::jsonb where id = ${childCoach.id}`;
await publishAgain();
check("one birth date under 18 hides a person, whatever the others say", !(await isNamed()));
await sql`delete from user_roles where id = ${childCoach.id}`;

// A corrected email ends what a stranger at the wrong address may hold.
const countAccess = async (userId) => {
  const [counts] = await sql`
    select (select count(*) from sessions where user_id = ${userId})::int as sessions,
      (select count(*) from password_resets where user_id = ${userId})::int as links`;
  return `${counts.sessions} ${counts.links}`;
};
await logIn(emailOf("child"), PASSWORD);
await sql`
  insert into password_resets (token_hash, user_id, expires_at)
  values (${`link-${run}`}, ${child.uid}, now() + interval '1 hour')`;
const savedChild = await get(`${BASE}/api/member?id=${child.id}`, adminCookie).then((r) => r.json());
const sameEmail = {
  ...savedChild.details, id: child.id, fullName: savedChild.fullName, email: savedChild.email,
  seenDetails: JSON.stringify(savedChild.details), seenName: savedChild.fullName, seenEmail: savedChild.email,
};
const accessBefore = await countAccess(child.uid);
const isSameSaved = (await edit(sameEmail)) === 200;
check("other corrections keep people logged in", isSameSaved && accessBefore === "1 1" && (await countAccess(child.uid)) === "1 1", accessBefore);
const isMoved = (await edit({ ...sameEmail, email: emailOf("moved") })) === 200;
const accessAfter = await countAccess(child.uid);
check("a corrected email ends every session and link", isMoved && accessAfter === "0 0", accessAfter);
const strangersTry = await logIn(emailOf("moved"), PASSWORD);
check("and the old password", strangersTry.status === 401, strangersTry.status);
const movedBack = { ...sameEmail, seenEmail: emailOf("moved"), email: emailOf("child") };
const editAnswer = await sendEdit(movedBack).then((r) => r.json());
check("the admin is told that the member needs a new password", editAnswer.warning?.includes("Press Reset password"), editAnswer);
const givenPassword = await post("/api/member/password", { userId: child.uid }, { cookie: adminCookie }).then((r) => r.json());
check("and a reset password works", (await logIn(emailOf("child"), givenPassword.password)).status === 200);

const [left, right] = await Promise.all(["Left", "Right"].map((motherName) => edit({ ...change, motherName })));
check("of two changes at the same moment, one is refused", [left, right].toSorted().join() === "200,409", `${left}, ${right}`);
const latest = await get(`${BASE}/api/member?id=${archer.id}`, adminCookie).then((r) => r.json());
const removal = { ...change, ...latest.details, seenDetails: JSON.stringify(latest.details), removedFiles: ["identityBack", "photo"] };
const isRemoved = (await edit(removal)) === 200;
const { files: filesLeft } = await findRow("archer", "archer");
check("an admin removes an optional document, never a required one", isRemoved && latest.files.includes("identityBack") && !filesLeft.identityBack && Boolean(filesLeft.photo));

// The last page of a list, after the only person on it was approved.
const beyond = await get(`${BASE}/api/members?status=latest&page=500`, adminCookie).then((r) => r.json());
const lastPage = Math.ceil(beyond.total / beyond.pageSize);
check("a page past the end gives the last page", beyond.members.length > 0 && beyond.page === lastPage, `${beyond.page} of ${lastPage}`);

// Two lines without a member number, and one of a namesake who stays.
await sql`
  insert into activity (action, subject, subject_id) values
    ('Changed member details', ${`Older name ${run}, Archer`}, ${archer.id}),
    ('Reset password', ${`Older name ${run}`}, ${archer.uid}),
    ('Sent back', ${`Corrected archer ${run}, Archer`}, ${child.id})`;
const readNames = () => sql`select subject from activity where subject like ${`%archer ${run}%`} or subject like ${`Older name ${run}%`}`;

// Deleting. A person entered in a tournament stays until the entry is removed.
const remove = (id, cookie = adminCookie) => post("/api/member/delete", { id }, { cookie }).then(({ status }) => status);
const [cup] = await sql`
  insert into tournaments (name, level, venue, start_date, end_date, entry_deadline, categories, max_archers)
  values (${`Cup ${run}`}, 'State', 'X', '2099-01-02', '2099-01-02', '2099-01-01', array['Recurve'], 4) returning id`;
await sql`insert into entries (tournament_id, user_role_id) values (${cup.id}, ${archer.id})`;
check("a person entered in a tournament is not deleted", (await remove(archer.id)) === 409);
const isKept = await sql`delete from user_roles where id = ${archer.id}`.then(() => false, ({ code }) => code === "23503");
check("not even when the entry is made at that very moment", isKept);
await sql`delete from entries where tournament_id = ${cup.id}`;
await sql`delete from tournaments where id = ${cup.id}`;
check("members cannot delete registrations", (await remove(archer.id, memberCookie)) === 403);
check("an admin deletes one role", (await remove(archer.id)) === 200 && !(await findRow("archer", "archer")));
const fanRow = await findRow("archer", "fan");
check("the account stays while it has another role", Boolean(fanRow));
const namesAfterRole = (await readNames()).map(({ subject }) => subject);
check("deleting a role leaves a namesake's line alone", namesAfterRole.includes(`Corrected archer ${run}, Archer`));
check("and removes an older name of that role", !namesAfterRole.includes(`Older name ${run}, Archer`), namesAfterRole.join(" / "));
check("deleting the last role deletes the account", (await remove(fanRow.id)) === 200 && (await sql`select 1 from users where email = ${emailOf("archer")}`).length === 0);
const namesLeft = (await readNames()).map(({ subject }) => subject);
check("deleting the person leaves no older name", !namesLeft.some((text) => text.startsWith("Older name")), namesLeft.join(" / "));
const { activity } = await get(`${BASE}/api/activity`, adminCookie).then((r) => r.json());
const isRecorded = (action) => activity.some((entry) => entry.action === action && entry.by === "Test admin");
check("the activity list records changes and deletions", isRecorded("Changed member details") && isRecorded("Deleted registration"));
const ownActions = activity.filter(({ subject }) => subject === approved.member_id).map(({ action }) => action);
check("the activity list records an archer's own changes", ownActions.includes("Changed own photo") && ownActions.includes("Changed own category to Compound"), ownActions.join());
const { member_id: number } = approved;
const ownLines = activity.filter(({ subject }) => subject.endsWith(number));
const isNameGone = ownLines.every(({ subject }) => subject === number);
const hasReset = ownLines.some(({ action }) => action === "Reset password");
check("the activity list keeps the number of a deleted person, not the name", isNameGone && hasReset);
check("the activity list records downloads", isRecorded("Downloaded member list"));
check("members cannot read the activity list", (await get(`${BASE}/api/activity`, memberCookie)).status === 403);

if (process.env.SHOTS) {
  await adminPage.getByRole("button", { name: "Activity", exact: true }).click();
  await adminPage.getByText("Deleted registration").first().waitFor();
  await adminPage.screenshot({ path: `${process.env.SHOTS}/activity.png` });
}
check("no page errors", problems.length === 0, problems.join());
await browser.close();
await sql`delete from users where email like ${`%-${run}@example.test`}`;
finish();
