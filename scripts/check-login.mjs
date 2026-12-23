// Tests login for every role against the test database.
// 1. npm run dev:login        2. in a second terminal: npm run check:login
// Wait a minute between runs, because the login rate limit is part of the test.
import { neon } from "@neondatabase/serverless";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const BASE = "http://localhost:8799";
const COOKIE = "__Host-session";
if (process.env.TEST_DATABASE !== "1") throw new Error("Run this only against the test database.");

const lines = readFileSync(".accounts.dev", "utf8").trim().split("\n").map((line) => JSON.parse(line));
// A password reset adds a newer line for the same login, and the newest one counts.
const accountsByLogin = new Map();
for (const line of lines) accountsByLogin.set(line.login, { ...accountsByLogin.get(line.login), ...line });
const accounts = [...accountsByLogin.values()].filter((account) => account.roles);
const findAccount = (key) => accounts.find((account) => account.login === `${key}@example.test`);
const sql = neon(process.env.DATABASE_URL);

let passed = 0;
let failed = 0;
function check(name, isOk, detail = "") {
  if (isOk) passed++;
  else failed++;
  console.log(isOk ? "PASS" : "FAIL", name, isOk ? "" : detail);
}

function post(path, body, headers = {}) {
  return fetch(BASE + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: BASE, ...headers },
    body: JSON.stringify(body ?? {}),
  });
}
const readCookie = (response) => response.headers.get("set-cookie")?.split(";")[0] ?? "";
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

for (const [key, word] of [["pending", "waiting"], ["rejected", "not approved"]]) {
  const account = findAccount(key);
  const response = await post("/api/login", { login: account.login, password: account.password });
  const { message } = await response.json();
  check(`${key} account is refused with a reason`, response.status === 403 && message.includes(word), message);
}

const wrong = await post("/api/login", { login: findAccount("fan").login, password: "wrong" });
const unknown = await post("/api/login", { login: "nobody@example.test", password: "wrong" });
check("wrong password is refused", wrong.status === 401 && !readCookie(wrong), wrong.status);
check("unknown email gives the same answer", (await wrong.text()) === (await unknown.text()));

const crossSite = await post("/api/login", { login: admin.login, password: admin.password }, { Origin: "https://evil.example" });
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

// The same journey in a real browser.
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 850 } });
const problems = [];
page.on("pageerror", (error) => problems.push(error.message));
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
await page.getByText("Coach", { exact: true }).waitFor();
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

// The local counter restarts on every full minute, so do not start just before one.
const msLeftInMinute = 60_000 - (Date.now() % 60_000);
if (msLeftInMinute < 15_000) await new Promise((resolve) => setTimeout(resolve, msLeftInMinute + 500));
const statuses = [];
for (let attempt = 0; attempt < 7; attempt++) {
  statuses.push((await post("/api/login", { login: "guess@example.test", password: "x" })).status);
}
check("the sixth guess on one account is blocked", statuses.join() === "401,401,401,401,401,429,429", statuses.join());

console.log(`${passed} passed, ${failed} failed`);
process.exitCode = failed > 0 ? 1 : 0;
