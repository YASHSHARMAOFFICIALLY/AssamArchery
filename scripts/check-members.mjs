// Tests registration for every role, approval, district limits, private files, ID cards and
// passwords against the test database. Start the site first with: npm run dev:login
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { isFile, isShown, registrationForms } from "../src/lib/registration.ts";
import { publicRoles, roleLabels } from "../src/lib/roles.ts";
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
  register("archer", { key: "child", dob: childDob, district: "Jorhat" }).then(() => {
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

check("visitors cannot open private files", (await get(fileOf(archer))).status === 401);
check("other members cannot open private files", (await get(fileOf(archer), memberCookie)).status === 404);
check("other members cannot read an application", (await get(`${BASE}/api/member?id=${archer.id}`, memberCookie)).status === 404);
check("other members cannot list people", (await get(`${BASE}/api/members`, memberCookie)).status === 403);
check("other members cannot approve", (await post("/api/members", { id: archer.id, decision: "active" }, { cookie: memberCookie })).status === 403);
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
  await page.getByRole("button", { name: `Open ${name}` }).click();
  if (reason) await page.getByLabel(/^Reason/).fill(reason);
  await page.getByRole("button", { name: button, exact: true }).click();
  await page.getByText(new RegExp(`${name} was`)).waitFor();
}
for (const role of ["archer", "team_official", "technical_official", "escort_attendant", "fan"]) {
  await decideInBrowser(adminPage, role, "Approve");
}
const approved = await findRow("archer", "archer");
check("the admin approves in the browser", approved.status === "active");
check("approval gives a member ID", /^AAA-\d{5}$/.test(approved.member_id), approved.member_id);

const listed = JSON.stringify(await get(`${BASE}/api/public-members`).then((r) => r.json()));
check("approved archers are in the public list", listed.includes(approved.member_id));
check("the public list can be filtered by gender", /"gender":"(Male|Female|Other)"/.test(listed));
check("the public list has no private details", !/@|9876543210|2000-01-31/.test(listed));
await post("/api/members", { id: child.id, decision: "active" }, { cookie: adminCookie });
const relisted = await get(`${BASE}/api/public-members`).then((r) => r.json());
const [{ member_id: childId }] = await sql`select member_id from user_roles where id = ${child.id}`;
check("children are not in the public list", Boolean(childId) && !JSON.stringify(relisted).includes(childId));

await decideInBrowser(adminPage, "coach", "Reject", "Certificate is not readable");
const refused = await logIn(emailOf("coach"), PASSWORD);
check("a rejected person sees the reason", refused.status === 403 && refused.message.includes("not readable"), refused.message);
const thief = await sendForm({ ...fan, email: emailOf("coach"), password: "attacker password" }, fanFiles);
check("a stranger cannot take over a rejected account", thief.status === 200 && !(await findRow("coach", "fan")));
const stillOwner = await logIn(emailOf("coach"), PASSWORD);
check("the rejected person keeps their password", stillOwner.status === 403, stillOwner.status);
const oldFile = (await findRow("coach", "coach")).files.photo.key;
await register("coach");
const renewed = await findRow("coach", "coach");
check("a rejected person can register again", renewed.status === "pending" && renewed.files.photo.key !== oldFile);
const noReason = await post("/api/members", { id: renewed.id, decision: "rejected" }, { cookie: adminCookie });
check("rejecting needs a reason", noReason.status === 400, noReason.status);

// A district officer.
await adminPage.getByRole("button", { name: "Districts", exact: true }).click();
await adminPage.getByLabel("Officer's name").fill(`Officer ${run}`);
await adminPage.getByLabel("Officer's email").fill(emailOf("officer"));
await adminPage.getByLabel("District", { exact: true }).selectOption("Kamrup");
await adminPage.getByRole("button", { name: "Create login" }).click();
const officerPassword = await adminPage.locator("code").innerText();
const { cookie: officerCookie } = await logIn(emailOf("officer"), officerPassword);
const seen = await get(`${BASE}/api/members?status=pending`, officerCookie).then((r) => r.json());
check("an officer sees only their district", seen.members.length > 0 && seen.members.every(({ district }) => district === "Kamrup"));
check("an officer cannot open another district's person", (await get(`${BASE}/api/member?id=${child.id}`, officerCookie)).status === 404);
check("nor their files", (await get(fileOf(child), officerCookie)).status === 404);
const outside = await post("/api/members", { id: child.id, decision: "active" }, { cookie: officerCookie });
check("nor approve them", outside.status === 409, outside.status);
const inside = await post("/api/members", { id: renewed.id, decision: "active" }, { cookie: officerCookie });
check("an officer approves their own district", inside.status === 200, inside.status);
// A suspension by an admin stays until an admin ends it. An officer may end one made by officers.
await post("/api/members", { id: renewed.id, decision: "suspended" }, { cookie: adminCookie });
const undone = await post("/api/members", { id: renewed.id, decision: "active" }, { cookie: officerCookie });
const sentBack = await post("/api/members", { id: renewed.id, decision: "rejected", reason: "X" }, { cookie: officerCookie });
check("an officer cannot end an admin's suspension", undone.status === 409 && sentBack.status === 409, undone.status);
await sql`insert into user_roles (user_id, role, status, reject_reason) values (${renewed.user_id}, 'fan', 'rejected', 'Blurred')`;
const mixed = await logIn(emailOf("coach"), PASSWORD);
check("a suspended person is not told to register again", mixed.status === 403 && mixed.message.includes("contact the association"), mixed.message);
await sql`delete from user_roles where user_id = ${renewed.user_id} and role = 'fan'`;
await post("/api/members", { id: renewed.id, decision: "active" }, { cookie: adminCookie });
await post("/api/members", { id: renewed.id, decision: "suspended" }, { cookie: officerCookie });
const ended = await post("/api/members", { id: renewed.id, decision: "active" }, { cookie: officerCookie });
check("an officer can end their own suspension", ended.status === 200, ended.status);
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
await adminPage.getByRole("button", { name: `Activate Officer ${run}` }).waitFor();
check("a suspended officer is locked out at once", (await get(`${BASE}/api/members`, officerCookie)).status === 401);

// The member's own page, ID card and password.
const memberPage = await signIn(emailOf("archer"), PASSWORD);
await memberPage.getByText(`Member ID: ${approved.member_id}`).waitFor();
await memberPage.getByText("No events are announced yet.").or(memberPage.getByText("days left")).first().waitFor();
check("the overview passes the accessibility rules", (await findAxeProblems(memberPage)).length === 0, await findAxeProblems(memberPage));
if (process.env.SHOTS) await memberPage.screenshot({ path: `${process.env.SHOTS}/overview.png`, fullPage: true });
const ownPhoto = memberPage.getByRole("region", { name: "Membership" }).locator("img");
await memberPage.getByRole("button", { name: "Details", exact: true }).click();
await ownPhoto.waitFor();
const isOwnPhotoShown = await ownPhoto.evaluate((image) => image.decode().then(() => image.naturalWidth > 0));
check("a member sees their photo and details after login", isOwnPhotoShown && (await memberPage.getByText("Mother's name").isVisible()));
check("the details pass the accessibility rules", (await findAxeProblems(memberPage)).length === 0, await findAxeProblems(memberPage));
await memberPage.setViewportSize({ width: 360, height: 740 });
const memberOverflow = await memberPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check("the member area fits a phone", memberOverflow <= 0, memberOverflow);
await memberPage.setViewportSize({ width: 1280, height: 900 });
if (process.env.SHOTS) {
  await memberPage.screenshot({ path: `${process.env.SHOTS}/account.png`, fullPage: true });
}
await memberPage.getByRole("link", { name: "Open ID card" }).click();
await memberPage.getByText(approved.member_id).waitFor();
const isPhotoShown = await memberPage.locator("article img").last().evaluate((image) => image.decode().then(() => image.naturalWidth > 0));
check("the ID card shows the number and photo", isPhotoShown);
if (process.env.SHOTS) await memberPage.screenshot({ path: `${process.env.SHOTS}/card.png` });
const other = await get(`${BASE}/api/member?id=${renewed.id}`, (await logIn(emailOf("archer"), PASSWORD)).cookie);
check("a member cannot open someone else's card", other.status === 404, other.status);

await memberPage.getByRole("link", { name: "Back to my account" }).click();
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
const third = await post("/api/members", correction, { cookie: adminCookie });
check("an approved member can be sent back for correction", third.status === 200, third.status);
await post("/api/members", { id: archer.id, decision: "active" }, { cookie: adminCookie });
check("a sent back member is not approved without a new form", (await findRow("archer", "archer")).status === "rejected");
await sql`update user_roles set status = 'active' where id = ${archer.id}`;
const second = await sendForm({ ...fan, isAddingRole: true }, fanFiles, (await memberPage.context().cookies()).map(({ name, value }) => `${name}=${value}`).join("; "));
check("a member can add a second role", second.status === 200 && Boolean(await findRow("archer", "fan")), second.status);

await memberPage.goto(`${BASE}/account`);
await memberPage.getByText("Archery Fan: Waiting for approval").waitFor();
await sql`update user_roles set status = 'rejected', reject_reason = 'Blurred photo' where user_id = ${archer.user_id} and role = 'fan'`;
await memberPage.reload();
await memberPage.getByText("Reason: Blurred photo").waitFor();
const correctLink = memberPage.getByRole("link", { name: "Correct and send again" });
check("a member sees why a second role was sent back", (await correctLink.getAttribute("href")).startsWith("/register"));

const reset = await post("/api/member/password", { userId: archer.user_id }, { cookie: adminCookie }).then((r) => r.json());
check("the admin can reset a member's password", (await logIn(emailOf("archer"), reset.password)).status === 200);
await memberPage.goto(`${BASE}/account`);
check("a reset signs the person out everywhere", memberPage.url().endsWith("/login"), memberPage.url());
const [{ id: adminId }] = await sql`select id from users where email = ${admin.login}`;
check("an admin's password cannot be reset here", (await post("/api/member/password", { userId: adminId }, { cookie: adminCookie })).status === 400);

// An admin corrects a registration in the browser, documents included.
await adminPage.getByRole("button", { name: "Members", exact: true }).click();
await adminPage.getByLabel("Status").selectOption("active");
await adminPage.getByLabel("Search members").fill(emailOf("archer"));
await adminPage.getByText("1 found").waitFor();
const [file] = await Promise.all([
  adminPage.waitForEvent("download"),
  adminPage.getByRole("button", { name: "Download list" }).click(),
]);
const lines = readFileSync(await file.path(), "utf8").trim().split("\r\n");
const isArcherSaved = lines.some((line) => line.includes(approved.member_id) && line.includes(samples.phone));
check("the downloaded file has the people on the list", lines.length === 2 && isArcherSaved, lines.join(" / "));
await adminPage.getByRole("button", { name: `Open Test archer ${run}` }).first().click();
await adminPage.getByText("Mother's name").first().waitFor();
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

async function edit(data, cookie = adminCookie) {
  const form = new FormData();
  form.set("data", JSON.stringify(data));
  const response = await fetch(`${BASE}/api/member`, { method: "POST", headers: { Origin: BASE, cookie }, body: form });
  return response.status;
}
const { details } = await get(`${BASE}/api/member?id=${archer.id}`, adminCookie).then((r) => r.json());
const change = { ...details, id: archer.id, fullName: "X", email: emailOf("archer"), seenDetails: JSON.stringify(details) };
check("an old form cannot overwrite a newer change", (await edit({ ...change, seenDetails: JSON.stringify(unchanged.details) })) === 409);
check("an email in use is refused", (await edit({ ...change, email: emailOf("child") })) === 409);
check("wrong answers are refused", (await edit({ ...change, pin: "12" })) === 400);
check("members cannot change registrations", (await edit(change, memberCookie)) === 403);
check("officers cannot change registrations", (await edit(change, officerCookie)) !== 200);
check("visitors cannot change registrations", (await edit(change, "")) === 401);
check("a refused change saves nothing", (await findRow("archer", "archer")).details.pin === "781007");

const [left, right] = await Promise.all(["Left", "Right"].map((motherName) => edit({ ...change, motherName })));
check("of two changes at the same moment, one is refused", [left, right].toSorted().join() === "200,409", `${left}, ${right}`);
const latest = await get(`${BASE}/api/member?id=${archer.id}`, adminCookie).then((r) => r.json());
const removal = { ...change, ...latest.details, seenDetails: JSON.stringify(latest.details), removedFiles: ["identityBack", "photo"] };
const isRemoved = (await edit(removal)) === 200;
const { files: filesLeft } = await findRow("archer", "archer");
check("an admin removes an optional document, never a required one", isRemoved && latest.files.includes("identityBack") && !filesLeft.identityBack && Boolean(filesLeft.photo));

// Deleting. A person entered in a tournament stays until the entry is removed.
const remove = (id, cookie = adminCookie) => post("/api/member/delete", { id }, { cookie }).then(({ status }) => status);
const [cup] = await sql`
  insert into tournaments (name, level, venue, start_date, end_date, entry_deadline, categories, max_archers)
  values (${`Cup ${run}`}, 'State', 'X', '2099-01-02', '2099-01-02', '2099-01-01', array['Recurve'], 4) returning id`;
await sql`insert into entries (tournament_id, user_role_id) values (${cup.id}, ${archer.id})`;
check("a person entered in a tournament is not deleted", (await remove(archer.id)) === 409);
await sql`delete from entries where tournament_id = ${cup.id}`;
await sql`delete from tournaments where id = ${cup.id}`;
check("members cannot delete registrations", (await remove(archer.id, memberCookie)) === 403);
check("an admin deletes one role", (await remove(archer.id)) === 200 && !(await findRow("archer", "archer")));
const fanRow = await findRow("archer", "fan");
check("the account stays while it has another role", Boolean(fanRow));
check("deleting the last role deletes the account", (await remove(fanRow.id)) === 200 && (await sql`select 1 from users where email = ${emailOf("archer")}`).length === 0);
const { activity } = await get(`${BASE}/api/activity`, adminCookie).then((r) => r.json());
const isRecorded = (action) => activity.some((entry) => entry.action === action && entry.by === "Test admin");
check("the activity list records changes and deletions", isRecorded("Changed member details") && isRecorded("Deleted registration"));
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
