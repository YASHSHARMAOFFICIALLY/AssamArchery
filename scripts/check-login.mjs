// Tests login for every role against the test database.
// 1. npm run dev:login        2. in a second terminal: npm run check:login
// Takes about two minutes. Wait a minute between runs, because the login limits are part of the test.
import { createHash, randomBytes } from "node:crypto";
import { chromium } from "playwright-core";
import { hashPassword } from "../worker/password.ts";
import { createReset } from "../worker/password-reset.ts";
import { accounts, BASE, check, findAccount, finish, post, readCookie, sql } from "./test-helpers.mjs";

const COOKIE = "__Host-session";
// Counts from an earlier run would otherwise still apply.
await sql`delete from attempts`;
/** The rough limit per minute counts every login and every try to reset a password. */
const waitForNewMinute = () => new Promise((resolve) => setTimeout(resolve, 60_500 - (Date.now() % 60_000)));
const openAccount = (cookie) => fetch(`${BASE}/account`, { headers: { cookie }, redirect: "manual" });

// Every active account signs in and gets exactly its own roles.
await Promise.all(accounts.filter((account) => account.status === "active").map(async (account) => {
  const response = await post("/api/login", { login: account.login, password: account.password });
  const cookie = readCookie(response);
  const me = await fetch(`${BASE}/api/me`, { headers: { cookie } }).then((r) => r.json());
  const isSame = JSON.stringify(me.roles?.toSorted()) === JSON.stringify(account.roles.toSorted());
  check(`${account.login} signs in as ${account.roles.join(" + ")}`, response.status === 200 && isSame, response.status);
}));

const admin = findAccount("admin");
const byUsername = await post("/api/login", { login: ` ${admin.username.toUpperCase()} `, password: admin.password });
check("username works, any letter case", byUsername.status === 200, byUsername.status);
const setCookie = byUsername.headers.get("set-cookie") ?? "";
check("cookie is protected", ["HttpOnly", "Secure", "SameSite=Lax"].every((rule) => setCookie.includes(rule)), setCookie.replace(/=[^;]+/, "=..."));

for (const [key, word] of [["pending", "waiting"], ["rejected", "needs a correction"]]) {
  const account = findAccount(key);
  const response = await post("/api/login", { login: account.login, password: account.password });
  const { message } = await response.json();
  check(`${key} account is refused with a reason`, response.status === 403 && message.includes(word), message);
}

const wrong = await post("/api/login", { login: findAccount("fan").login, password: "wrong" });
const unknown = await post("/api/login", { login: `nobody-${Date.now()}@example.test`, password: "wrong" });
check("wrong password is refused", wrong.status === 401 && !readCookie(wrong), wrong.status);
check("unknown email gives the same answer", (await wrong.text()) === (await unknown.text()));

const crossSite = await post("/api/login", { login: admin.login, password: admin.password }, { Origin: "https://evil.example" });
const head = await fetch(`${BASE}/api/me`, { method: "HEAD" });
check("HEAD answers like GET", head.status === 401, head.status);
check("other websites cannot log in", crossSite.status === 403, crossSite.status);
check("broken request is refused", (await post("/api/login", { login: ["x"], password: 1 })).status === 400);

const nul = await post("/api/login", { login: "a\u0000", password: "x" });
check("hidden characters are refused", nul.status === 400, nul.status);
// Small enough to arrive whole: the local server drops connections answered mid-upload.
const huge = await post("/api/login", { login: "a", password: "x".repeat(10_000) });
check("oversized request is refused", huge.status === 400, huge.status);
const foreignLogout = await post("/api/logout", {}, { Origin: "https://evil.example" });
check("other websites cannot log people out", foreignLogout.status === 403, foreignLogout.status);
const similarPage = await fetch(`${BASE}/accountability`, { redirect: "manual" });
check("similar public addresses do not need a login", similarPage.status === 404, similarPage.status);

for (const path of ["/account", "/account.html", "/account/", "/account.txt"]) {
  const response = await fetch(BASE + path, { redirect: "manual" });
  const isBlocked = response.status === 302 && response.headers.get("location")?.endsWith("/login");
  check(`${path} is closed to visitors`, isBlocked, response.status);
}
check("made-up cookie is refused", (await openAccount(`${COOKIE}=made-up`)).status === 302);

// Losing the role or the session ends access at once.
const cookie = readCookie(byUsername);
check("signed-in account page opens", (await openAccount(cookie)).status === 200);
const setAdminStatus = (status) => sql`
  update user_roles set status = ${status} where user_id = (select id from users where email = ${admin.login})
`;
try {
  await setAdminStatus("suspended");
  const suspended = await openAccount(cookie);
  check("suspended role loses access at once", suspended.status === 302, suspended.status);
} finally {
  await setAdminStatus("active");
}
await sql`update sessions set expires_at = now() - interval '1 second' where user_id = (select id from users where email = ${admin.login})`;
check("expired session is refused", (await openAccount(cookie)).status === 302);

await waitForNewMinute();
// A forgotten password. The email itself is only simulated here, so the link is made by hand.
const forgetful = { email: `forgot-${Date.now()}@example.test`, password: "old password", newPassword: "new password" };
const [{ id: forgetfulId }] = await sql`
  insert into users (email, full_name, password_hash)
  values (${forgetful.email}, 'Forgetful Test', ${await hashPassword(forgetful.password)}) returning id
`;
await sql`
  insert into user_roles (user_id, role, status) values (${forgetfulId}, 'fan', 'active')
`;
const countLinks = async (email) => {
  const [{ count }] = await sql`
    select count(*)::int as count from password_resets join users on users.id = user_id where email = ${email}
  `;
  return count;
};
/** The link is saved after the answer, so it may take a moment. */
async function waitForLink(email) {
  for (let i = 0; i < 20 && await countLinks(email) === 0; i++) await new Promise((r) => setTimeout(r, 250));
  return countLinks(email);
}
async function makeLink(age) {
  const token = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(token).digest("hex");
  await sql`
    insert into password_resets (token_hash, user_id, expires_at)
    values (${hash}, ${forgetfulId}, now() + ${age}::interval)
  `;
  return token;
}
const reset = (token, password) => post("/api/reset-password", { token, password });
const asked = await post("/api/forgot-password", { email: forgetful.email });
const askedUnknown = await post("/api/forgot-password", { email: `nobody-${Date.now()}@example.test` });
check("an unknown email gets the same answer", asked.status === 200 && (await asked.text()) === (await askedUnknown.text()));
check("a link is made for a member", (await waitForLink(forgetful.email)) === 1);
await post("/api/forgot-password", { email: admin.login });
await new Promise((resolve) => setTimeout(resolve, 2000));
check("an admin gets no link", (await countLinks(admin.login)) === 0);
const oldSession = readCookie(await post("/api/login", { login: forgetful.email, password: forgetful.password }));
const named = await createReset(sql, forgetful.email);
check("a failed email names the registration, not the person", /^registration [0-9a-f-]{36}$/.test(named.about), named.about);
await Promise.all([1, 2].map(() => post("/api/forgot-password", { email: forgetful.email })));
const fourth = await post("/api/forgot-password", { email: forgetful.email });
check("a fourth link in 15 minutes is refused openly", fourth.status === 429, fourth.status);
// As if 15 minutes went by after every third one. The count for the whole day stays.
const endShortCounts = () => sql`delete from attempts where expires_at < now() + interval '1 hour'`;
await endShortCounts();
await Promise.all([1, 2, 3].map(() => post("/api/forgot-password", { email: forgetful.email })));
await endShortCounts();
const seventh = await post("/api/forgot-password", { email: forgetful.email });
const seventhText = (await seventh.json()).message;
check("a seventh link on one day is refused", seventh.status === 429 && seventhText.includes("today"), seventhText);
check("an old link is refused", (await reset(await makeLink("-1 minute"), forgetful.newPassword)).status === 400);
check("a made-up link is refused", (await reset("x".repeat(43), forgetful.newPassword)).status === 400);
const link = await makeLink("1 hour");
check("a short password is refused", (await reset(link, "short")).status === 400);

// The same journey in a real browser.
await sql`delete from attempts where expires_at > now() + interval '1 hour'`;

await waitForNewMinute();
// Someone who guessed too often, and then uses the link.
const wrongGuesses = Array.from({ length: 9 }, () => post("/api/login", { login: forgetful.email, password: "wrong" }));
await Promise.all(wrongGuesses);
const locked = await post("/api/login", { login: forgetful.email, password: forgetful.password });
check("nine wrong passwords lock the login", locked.status === 429, locked.status);

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 850 } });
const problems = [];
page.on("pageerror", (error) => problems.push(error.message));
await page.goto(`${BASE}/forgot-password`);
await page.getByLabel("Email of your account").fill(forgetful.email);
await page.getByRole("button", { name: "Send me a link" }).click();
await page.getByText("a link is on its way").waitFor();
if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/forgot.png` });
await page.goto(`${BASE}/reset-password#${link}`);
await page.getByLabel("New password").fill(forgetful.newPassword);
if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/reset.png` });
await page.getByRole("button", { name: "Save new password" }).click();
await page.getByText("Your new password is saved").waitFor();
check("a link works in the browser", true);
check("a link works only once", (await reset(link, "another password")).status === 400);
check("every other link ends too", (await countLinks(forgetful.email)) === 0);
check("the old session is closed", (await openAccount(oldSession)).status === 302);
const oldTry = await post("/api/login", { login: forgetful.email, password: forgetful.password });
const newTry = await post("/api/login", { login: forgetful.email, password: forgetful.newPassword });
check("only the new password works", oldTry.status === 401 && newTry.status === 200, `${oldTry.status} ${newTry.status}`);
await sql`delete from users where id = ${forgetfulId}`;
const coach = findAccount("coach");
await page.goto(`${BASE}/login`);
await page.getByLabel("Email / Username").fill(coach.login);
await page.getByLabel("Password", { exact: true }).fill("wrong");
await page.getByRole("button", { name: "Log in" }).click();
await page.getByText("password is incorrect").waitFor();
await page.getByLabel("Password", { exact: true }).fill(coach.password);
await page.getByRole("button", { name: "Show password" }).click();
check("eye button shows the password", (await page.locator("#password").getAttribute("type")) === "text");
await page.getByRole("button", { name: "Hide password" }).click();
await page.getByRole("button", { name: "Log in" }).click();
await page.waitForURL("**/account");
await page.getByRole("button", { name: "Registration Form - Coach" }).waitFor();
check("browser login opens the account page", true);
const visibleToScripts = await page.evaluate(() => document.cookie);
check("page scripts cannot read the cookie", !visibleToScripts.includes("session"));

await page.route("**/api/logout", (route) => route.abort());
await page.getByRole("button", { name: "Log out" }).click();
await page.getByText("You are still logged in").waitFor();
check("failed log out tells the user", true);
await page.unroute("**/api/logout");
await page.getByRole("button", { name: "Log out" }).click();
await page.waitForURL("**/login");
await page.goto(`${BASE}/account`);
check("log out closes the account page", page.url().endsWith("/login"), page.url());
check("no page errors", problems.length === 0, problems.join());

await browser.close();

// The rough limit per minute counts every login above, so start this in a new minute.
await waitForNewMinute();
const target = `guess-${Date.now()}@example.test`;
const guesses = Array.from({ length: 10 }, () => post("/api/login", { login: target, password: "x" }));
const statuses = (await Promise.all(guesses)).map((response) => response.status);
const allowed = statuses.filter((status) => status === 401).length;
check("exactly 8 of 10 guesses at once are allowed", allowed === 8, statuses.join());

finish();
