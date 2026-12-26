// Tests the yearly fee against the test database. It starts its own server on port 8798 and plays the part of
// Razorpay itself, so no key and no money is needed. Build first: STATIC_EXPORT=1 npx next build
import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { chromium } from "playwright-core";
import { readDay, yearlyFees } from "../src/lib/fees.ts";
import { hashPassword } from "../worker/password.ts";
import { accounts, BASE, check, finish, logIn, post, sql } from "./test-helpers.mjs";

const RAZORPAY_PORT = 8797;
const WEBHOOK_SECRET = "test webhook secret";
const PASSWORD = "payment password";
const run = Date.now();

// The stand-in for Razorpay.
const orders = new Map();
let losesNextAnswer = false;
let refusesKeys = false;

function createFakeOrder({ amount, receipt }) {
  const known = [...orders.values()].find((order) => order.receipt === receipt);
  if (known) return known;
  const order = { id: `order_${run}_${orders.size}`, amount, receipt, payments: [] };
  orders.set(order.id, order);
  return order;
}

const listFakePayments = () => [...orders.values()].flatMap(({ payments }) => payments);

function answerAsRazorpay(url, body) {
  if (url.startsWith("/refunds")) {
    const refunded = listFakePayments().filter(({ status }) => status === "refunded");
    return { items: refunded.map(({ id }) => ({ payment_id: id })) };
  }
  const paymentId = url.match(/^\/payments\/(.+)$/)?.[1];
  if (paymentId) return listFakePayments().find(({ id }) => id === paymentId);
  const orderId = url.match(/^\/orders\/(.+)\/payments$/)?.[1];
  if (orderId) return { items: orders.get(orderId)?.payments ?? [] };
  const shownOrder = orders.get(url.match(/^\/orders\/(.+)$/)?.[1]);
  if (shownOrder) return { id: shownOrder.id, status: shownOrder.isPaid ? "paid" : "attempted" };
  if (url.startsWith("/orders?")) return { items: [] };
  return createFakeOrder(JSON.parse(body));
}

const razorpay = createServer(async (request, response) => {
  let body = "";
  for await (const part of request) body += part;
  const answer = answerAsRazorpay(request.url, body);
  if (refusesKeys) {
    response.statusCode = 401;
    response.end(JSON.stringify({ error: { code: "BAD_REQUEST_ERROR", description: "Authentication failed" } }));
    return;
  }
  response.statusCode = losesNextAnswer ? 500 : 200;
  losesNextAnswer = false;
  response.end(JSON.stringify(answer));
}).listen(RAZORPAY_PORT);

const nowInSeconds = () => Math.floor(Date.now() / 1000);

/** Someone pays, and only Razorpay knows it so far. */
function payAtRazorpay(orderId, change = {}) {
  const order = orders.get(orderId);
  const payment = {
    id: `pay_${run}_${orderId.split("_").at(-1)}`, order_id: orderId, amount: order.amount,
    currency: "INR", status: "captured", created_at: nowInSeconds(), ...change,
  };
  order.payments = [payment];
  // As at Razorpay, an order stays paid after a refund.
  order.isPaid ||= payment.status === "captured";
  return payment;
}

function sendMessage(payment, secret = WEBHOOK_SECRET) {
  const body = JSON.stringify({ event: "payment", payload: { payment: { entity: payment } } });
  const signature = createHmac("sha256", secret).update(body).digest("hex");
  const headers = { "Content-Type": "application/json", "X-Razorpay-Signature": signature };
  return fetch(`${BASE}/api/payment/webhook`, { method: "POST", headers, body });
}

// The site, with the fee switched on.
const keys = {
  RAZORPAY_KEY_ID: "rzp_test_standin",
  RAZORPAY_KEY_SECRET: "test key secret",
  RAZORPAY_WEBHOOK_SECRET: WEBHOOK_SECRET,
  RAZORPAY_URL: `http://localhost:${RAZORPAY_PORT}`,
  DATABASE_URL: process.env.DATABASE_URL,
};
const KEY_FILE = ".dev.vars.payments";
writeFileSync(KEY_FILE, Object.entries(keys).map(([name, value]) => `${name}="${value}"`).join("\n"), { mode: 0o600 });
if (await fetch(BASE).then(() => true, () => false)) throw new Error("Something already runs on port 8798.");
const server = spawn("npx", ["wrangler@4.175.0", "dev", "--port", "8798", "--env-file", KEY_FILE], {
  stdio: process.env.SHOW_LOG ? "inherit" : "ignore", detached: true,
});
const stopServer = () => {
  razorpay.close();
  try {
    process.kill(-server.pid);
  } catch {
    // It has already stopped.
  }
};
process.on("exit", stopServer);
for (let attempt = 0; attempt < 120; attempt++) {
  if (await fetch(`${BASE}/login`).then((r) => r.ok, () => false)) break;
  await new Promise((resolve) => setTimeout(resolve, 500));
}

await sql`delete from attempts`;
await sql`delete from problems`;
await sql`delete from nightly_runs`;
const passwordHash = await hashPassword(PASSWORD);
const people = [];

async function addMember(name, role = "archer", status = "active") {
  const email = `pay-${name}-${run}@example.test`;
  const memberId = `P-${name}-${run}`;
  const details = JSON.stringify({ phone: "9876543210", dob: "2000-01-31", playingCategory: "Recurve" });
  const [user] = await sql`
    insert into users (email, full_name, password_hash) values (${email}, ${`Payer ${name}`}, ${passwordHash}) returning id`;
  const [row] = await sql`
    insert into user_roles (user_id, role, status, member_id, details)
    values (${user.id}, ${role}, ${status}, ${memberId}, ${details}::jsonb) returning id`;
  // Lets someone whose first role still waits log in.
  if (status !== "active") await sql`insert into user_roles (user_id, role, status) values (${user.id}, 'fan', 'active')`;
  people.push(user.id);
  const { cookie } = await logIn(email, PASSWORD);
  return { id: row.id, email, memberId, cookie };
}

/** Starts a payment from a screen that is up to date, unless "body" says otherwise. */
async function start(person, body = {}) {
  const seenPaidUntil = await readEnd(person);
  return post("/api/payment/start", { id: person.id, seenPaidUntil, ...body }, { cookie: person.cookie });
}
const startOrder = async (person, body) => (await start(person, body)).json();
const confirm = (person, seenPaidUntil = null) => {
  return post("/api/payment/confirm", { id: person.id, seenPaidUntil }, { cookie: person.cookie }).then((r) => r.json());
};

async function readEnd(person) {
  const [{ end }] = await sql`select paid_until::text as end from user_roles where id = ${person.id}`;
  return end;
}
const year = Number(readDay().slice(0, 4));
const thisYear = `${year}-12-31`;
const nextYear = `${year + 1}-12-31`;

const ana = await addMember("ana");
const ben = await addMember("ben", "coach");
const waiting = await addMember("waiting", "archer", "pending");

// Who may pay, and how much.
check("visitors cannot start a payment", (await start({ ...ana, cookie: "" })).status === 401);
check("nobody pays for someone else's registration", (await start({ ...ana, cookie: ben.cookie })).status === 404);
check("nobody pays before approval", (await start(waiting)).status === 404);
const evil = await post("/api/payment/start", { id: ana.id }, { cookie: ana.cookie, Origin: "https://evil.test" });
check("another website cannot start a payment", evil.status === 403);
const [first, sameMoment] = await Promise.all([startOrder(ana, { amount: 100 }), startOrder(ana)]);
check("two first clicks at the same time get the same order", first.orderId === sameMoment.orderId, sameMoment);
check("the server chooses the amount", first.amount === yearlyFees.archer * 100, first.amount);
const executive = await addMember("executive", "executive_member");
check("an executive member pays 1000 rupees", (await startOrder(executive)).amount === 100_000);
check("the secret stays on the server", !JSON.stringify(first).includes("secret"));
const again = await Promise.all([startOrder(ana), startOrder(ana), startOrder(ana)]);
check("trying again uses the same order", again.every(({ orderId }) => orderId === first.orderId), again);

// What the browser says does not count.
const unpaid = await confirm(ana);
check("nothing is paid because the browser says so", unpaid.isPaid === false && (await readEnd(ana)) === null);

// Messages from Razorpay.
const payment = payAtRazorpay(first.orderId);
check("a message with a wrong signature is refused", (await sendMessage(payment, "guess")).status === 400);
check("a message without a signature is refused", (await post("/api/payment/webhook", {})).status === 400);
const cheap = await sendMessage({ ...payment, amount: 100 });
check("a smaller amount does not count", cheap.status === 200 && (await readEnd(ana)) === null);
await sendMessage({ ...payment, currency: "USD" });
await sendMessage({ ...payment, status: "failed" });
await sendMessage({ ...payment, status: "authorized" });
check("only captured rupees count", (await readEnd(ana)) === null);
const sent = await Promise.all([1, 2, 3, 4, 5].map(() => sendMessage(payment)));
const anaEnd = await readEnd(ana);
check("a message that arrives five times adds one year", sent.every((r) => r.status === 200) && anaEnd === thisYear, anaEnd);
check("the browser learns about it", (await confirm(ana)).isPaid === true);
const old = await start(ana, { seenPaidUntil: null }).then((r) => r.json());
check("an old screen cannot take a second fee, not even in December", old.state === "paid" && !old.orderId, old);
await sql`update user_roles set paid_until = ${nextYear} where id = ${ana.id}`;
check("the year after next cannot be paid", (await startOrder(ana)).state === "changed");
await sql`update user_roles set paid_until = ${thisYear} where id = ${ana.id}`;
check("an unknown order is accepted and ignored", (await sendMessage({ ...payment, order_id: "order_x" })).status === 200);

// No message arrives: the return from the window, the next try, and the night each find the payment.
const benOrder = await startOrder(ben);
payAtRazorpay(benOrder.orderId, { status: "authorized" });
const early = await start(ben);
check("nobody pays twice while the bank is slow", early.status === 409, early.status);
check("and the member is told to wait", (await confirm(ben)).message?.includes("Do not pay again"));
payAtRazorpay(benOrder.orderId);
check("the return from the window finds the payment", (await confirm(ben)).isPaid && (await readEnd(ben)) === thisYear);

const cai = await addMember("cai");
payAtRazorpay((await startOrder(cai)).orderId);
check("the next try finds the payment", (await startOrder(cai)).state === "paid" && (await readEnd(cai)) === thisYear);

const dev = await addMember("dev");
payAtRazorpay((await startOrder(dev)).orderId);
await fetch(`${BASE}/cdn-cgi/handler/scheduled`);
check("the night finds the payment", (await readEnd(dev)) === thisYear, await readEnd(dev));

// Renewal.
await sql`update user_roles set paid_until = ${`${year - 1}-12-31`} where id = ${dev.id}`;
await sql`update payments set paid_at = paid_at - interval '1 year' where user_role_id = ${dev.id}`;
await sendMessage(payAtRazorpay((await startOrder(dev)).orderId));
check("a late renewal is for this year", (await readEnd(dev)) === thisYear, await readEnd(dev));
// Made by hand, because the site gives such an order only from 1 November.
const nextOrder = `order_${run}_next`;
orders.set(nextOrder, { id: nextOrder, amount: 20000, payments: [] });
await sql`
  insert into payments (user_role_id, member_id, role, amount, key_id, order_id)
  values (${dev.id}, ${dev.memberId}, 'archer', 20000, 'rzp_test_standin', ${nextOrder})`;
await sendMessage(payAtRazorpay(nextOrder));
check("renewing early is for the next year", (await readEnd(dev)) === nextYear, await readEnd(dev));

// A lost answer, and a changed fee.
const eva = await addMember("eva");
losesNextAnswer = true;
check("a failure at Razorpay is an error", (await start(eva)).status === 500);
const count = orders.size;
const evaOrder = await startOrder(eva);
check("a lost answer does not make a second order", orders.size === count && Boolean(evaOrder.orderId));
await sql`update payments set amount = 9900 where order_id = ${evaOrder.orderId}`;
orders.get(evaOrder.orderId).amount = 9900;
const newOrder = await startOrder(eva);
check("a new fee makes a new order", newOrder.orderId !== evaOrder.orderId && newOrder.amount === 20000);
await sendMessage(payAtRazorpay(evaOrder.orderId));
check("a payment for the older order still counts", (await readEnd(eva)) === thisYear);

// Refunds are made in the Razorpay dashboard.
await sendMessage({ ...payment, status: "refunded" });
check("a full refund takes the year back", (await readEnd(ana)) === null, await readEnd(ana));
await sendMessage(payment);
check("an older message cannot undo the refund", (await readEnd(ana)) === null);
const taken = await start(ana, { seenPaidUntil: thisYear }).then((r) => r.json());
check("nobody is thanked for a payment that was returned", taken.state === "changed", taken);

// Two tries for one order. Razorpay returns the late one, and only the other one counts.
const readRow = async (orderId) => (await sql`select * from payments where order_id = ${orderId}`)[0];
for (const isRefundFirst of [false, true]) {
  const name = isRefundFirst ? "gus" : "hal";
  const person = await addMember(name);
  const { orderId } = await startOrder(person);
  const good = payAtRazorpay(orderId);
  const late = { ...good, id: `${good.id}_late`, status: "refunded" };
  for (const message of isRefundFirst ? [late, good] : [good, late]) await sendMessage(message);
  const row = await readRow(orderId);
  const isKept = (await readEnd(person)) === thisYear && row.status === "paid" && row.payment_id === good.id;
  check(`a returned second try does not touch the paid year (${isRefundFirst ? "refund" : "payment"} first)`, isKept, row);
  await sendMessage({ ...late, status: "captured" });
  check("and an older message about it does not count", (await readEnd(person)) === thisYear);
}

// The money went back before the site ever heard that it had arrived.
for (const isTold of [true, false]) {
  const person = await addMember(isTold ? "lea" : "max");
  const { orderId } = await startOrder(person);
  payAtRazorpay(orderId);
  const returned = payAtRazorpay(orderId, { status: "refunded" });
  if (isTold) await sendMessage(returned);
  const fresh = await startOrder(person);
  const isNew = fresh.state === "open" && fresh.orderId !== orderId;
  check(`a member can pay again after an unseen payment was returned (${isTold ? "message" : "no message"})`, isNew, fresh);
  await sendMessage({ ...returned, status: "captured" });
  check("and the returned one never counts", (await readEnd(person)) === null && (await readRow(orderId)).status === "refunded");
  await sendMessage(payAtRazorpay(fresh.orderId));
  check("the new payment counts", (await readEnd(person)) === thisYear);
}
const ned = await addMember("ned");
const { orderId: nedOrder } = await startOrder(ned);
payAtRazorpay(nedOrder, { status: "refunded" });
check("a returned late try alone keeps the order", (await startOrder(ned)).orderId === nedOrder);

// The year is the one the member paid in, however late we hear about it.
const ida = await addMember("ida");
const lastNight = Date.parse(`${year}-01-01T00:00:00+05:30`) / 1000 - 60;
await sendMessage(payAtRazorpay((await startOrder(ida)).orderId, { created_at: lastNight }));
check("a fee paid on 31 December does not buy the next year", (await readEnd(ida)) === `${year - 1}-12-31`, await readEnd(ida));

// Two fees by mistake: whichever one goes back, the other one is for this year.
const jon = await addMember("jon");
const firstFee = payAtRazorpay((await startOrder(jon)).orderId, { created_at: nowInSeconds() - 60 });
await sql`update payments set status = 'replaced' where order_id = ${firstFee.order_id}`;
const found = await startOrder(jon);
check("a payment for a replaced order is found before a new one is made", found.state === "paid", found);
// Made by hand, because the site gives no second order here.
const secondOrder = `order_${run}_second`;
orders.set(secondOrder, { id: secondOrder, amount: 20000, payments: [] });
await sql`
  insert into payments (user_role_id, member_id, role, amount, key_id, order_id)
  values (${jon.id}, ${jon.memberId}, 'archer', 20000, 'rzp_test_standin', ${secondOrder})`;
await sendMessage(payAtRazorpay(secondOrder));
check("a second fee is for the next year", (await readEnd(jon)) === nextYear);
payAtRazorpay(firstFee.order_id, { status: "refunded" });
await fetch(`${BASE}/cdn-cgi/handler/scheduled`);
check("the night finds a refund, and one fee is left for one year", (await readEnd(jon)) === thisYear, await readEnd(jon));

// Who sees receipts.
const readReceipts = (person, cookie) => fetch(`${BASE}/api/payments?id=${person.id}`, { headers: { cookie } });
check("members see only their own receipts", (await readReceipts(ana, ben.cookie)).status === 404);
const { payments } = await readReceipts(ana, ana.cookie).then((r) => r.json());
check("a refund is shown", payments.length === 1 && payments[0].status === "refunded", payments);

// The member's screen. The payment window itself belongs to Razorpay, so a small one stands in for it.
const browser = await chromium.launch({ channel: "chrome", headless: true });
const problems = [];

async function signIn(login, password) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(15_000);
  page.on("pageerror", (error) => problems.push(error.message));
  await page.goto(`${BASE}/login`);
  await page.locator('[name="login"]').fill(login);
  await page.locator('[name="password"]').fill(password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL("**/account");
  return page;
}

async function findAxeProblems(page) {
  await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  const { violations } = await page.evaluate(() => window.axe.run());
  return violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`);
}

const fay = await addMember("fay");
const page = await signIn(fay.email, PASSWORD);
const shoot = (name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
let closesWindow = true;
await page.exposeFunction("payAtRazorpay", (orderId) => {
  if (!closesWindow) payAtRazorpay(orderId);
  return closesWindow;
});
await page.route("https://checkout.razorpay.com/**", (route) => route.fulfill({
  contentType: "text/javascript",
  body: `window.Razorpay = function (options) {
    this.open = async () => {
      window.lastOptions = JSON.parse(JSON.stringify(options));
      const isClosed = await window.payAtRazorpay(options.order_id);
      if (isClosed) options.modal.ondismiss(); else options.handler({});
    };
  };`,
}));
const policy = (await page.goto(`${BASE}/account`)).headers()["content-security-policy"];
const loginPolicy = (await fetch(`${BASE}/login`)).headers.get("content-security-policy");
check("only the account page may load Razorpay", policy.split("razorpay.com").length === 3 && !loginPolicy.includes("razorpay"), policy);
const payButton = page.getByRole("button", { name: "Pay ₹200" });
await payButton.waitFor();
check("there is no ID card before the payment", (await page.getByRole("article", { name: "ID card" }).count()) === 0);
await shoot("fee-due");
const dueProblems = await findAxeProblems(page);
check("the fee passes the accessibility rules", dueProblems.length === 0, dueProblems);
await payButton.click();
await page.waitForFunction(() => window.lastOptions);
await payButton.and(page.locator(":enabled")).waitFor();
// From a page that was loaded by itself, whose rules do not allow Razorpay.
await page.goto(`${BASE}/register/archer?add-role`);
await page.getByRole("link", { name: "Open my account" }).click();
await payButton.waitFor();
await page.evaluate(() => delete window.lastOptions);
await payButton.click();
await page.waitForFunction(() => window.lastOptions);
await payButton.and(page.locator(":enabled")).waitFor();
check("the payment window also opens after the register page", true);
check("closing the window changes nothing", (await readEnd(fay)) === null);
closesWindow = false;
await payButton.click();
await page.getByText("Payment received. Thank you.").waitFor();
await page.getByRole("article", { name: "ID card" }).getByText("Valid up to").waitFor();
check("the ID card opens after the payment", true);
await page.getByText("Receipts").waitFor();
await shoot("fee-paid");
const paidProblems = await findAxeProblems(page);
check("the receipt passes the accessibility rules", paidProblems.length === 0, paidProblems);
await page.setViewportSize({ width: 360, height: 740 });
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check("the fee fits a phone", overflow <= 0, overflow);
await shoot("fee-paid-phone");
await page.close();

// The office.
const admin = accounts.find(({ roles }) => roles.includes("admin"));
const office = await signIn(admin.login, admin.password);
await office.getByRole("button", { name: "Members", exact: true }).click();
await office.getByRole("button", { name: "Fee due", exact: true }).click();
await office.getByLabel("Search members").fill(ana.memberId);
await office.getByText("1 found", { exact: true }).waitFor();
check("the office lists whose fee is due", await office.getByText("Payer ana").isVisible());
await office.getByRole("button", { name: "Open Payer ana" }).click();
await office.getByText("Not paid yet.").waitFor();
check("the office cannot pay for someone", (await office.getByRole("button", { name: /₹/ }).count()) === 0);
// The Health tab: what works, what does not, and why.
const zoe = await addMember("zoe");
const { orderId: zoeOrder } = await startOrder(zoe);
await sendMessage({ ...payment, id: `pay_${run}_zoe`, order_id: zoeOrder, status: "failed", error_description: "Bank declined", error_reason: "payment_failed" });
const { cookie: healthCookie } = await logIn(admin.login, admin.password);
const readHealth = (cookie = healthCookie) => fetch(`${BASE}/api/health`, { headers: { cookie } });
check("members cannot see the health of the site", (await readHealth(ana.cookie)).status === 403);
check("visitors neither", (await readHealth("")).status === 401);
const health = await readHealth().then((r) => r.json());
check("all four parts work", health.checks.map(({ state }) => state).join() === "good,good,good,good", health.checks);
const lost = health.problems.find(({ kind }) => kind === "payment-lost");
check("money that fits no membership is listed with its number", lost?.detail.includes("order_x"), health.problems);
const guessed = health.problems.find(({ kind }) => kind === "payment-message");
check("so is a message with a wrong signature", guessed?.count === 1, guessed);
const stopped = health.stoppedPayments.find(({ memberId }) => memberId === zoe.memberId);
check("a failed payment is listed with the reason of the bank", stopped?.reason === "Bank declined (payment_failed)", stopped);
const crash = { kind: "browser-error", detail: `Test crash ${run}` };
await Promise.all([1, 2, 3].map(() => post("/api/problem", crash, { cookie: ana.cookie })));
await post("/api/problem", { ...crash, kind: "payment-lost" }, { cookie: ana.cookie });
check("visitors cannot report", (await post("/api/problem", crash)).status === 401);
const counted = (await readHealth().then((r) => r.json())).problems.filter(({ detail }) => detail === crash.detail);
check("the same error is counted, and a browser cannot invent a payment problem", counted.length === 1 && counted[0].count === 3, counted);

refusesKeys = true;
await office.goto(`${BASE}/account`);
await office.getByRole("button", { name: /^Website health/ }).getByText(/problems? to look at/).waitFor();
await office.getByRole("button", { name: /^Website health/ }).click();
await office.getByRole("heading", { name: "Something needs attention" }).waitFor();
const failedStart = await start(await addMember("yan"));
check("a payment that cannot start is refused, not lost", failedStart.status === 500, failedStart.status);
check("the exact reason of Razorpay is shown", await office.getByText("Razorpay answered 401: BAD_REQUEST_ERROR Authentication failed").first().isVisible());
await office.getByRole("button", { name: "Check again" }).click();
await office.getByText("A member could not start or confirm a payment").waitFor();
check("a payment that could not start is listed", true);
refusesKeys = false;
const healthProblems = await findAxeProblems(office);
check("the Health tab passes the accessibility rules", healthProblems.length === 0, healthProblems);
if (process.env.SHOTS) await office.screenshot({ path: `${process.env.SHOTS}/health.png`, fullPage: true });
await office.setViewportSize({ width: 360, height: 740 });
const healthOverflow = await office.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check("the Health tab fits a phone", healthOverflow <= 0, healthOverflow);
if (process.env.SHOTS) await office.screenshot({ path: `${process.env.SHOTS}/health-phone.png`, fullPage: true });
for (const { id } of (await readHealth().then((r) => r.json())).problems) await post("/api/health/solve", { id }, { cookie: healthCookie });
await office.getByRole("button", { name: "Check again" }).click();
await office.getByRole("heading", { name: "Everything works" }).waitFor();
check("solved problems leave the list", await office.getByText("No open problems.").isVisible());
await sql`update nightly_runs set finished_at = now() - interval '3 days'`;
const lateNight = (await readHealth().then((r) => r.json())).checks.find(({ name }) => name === "Nightly job");
check("a nightly job that stopped is noticed", lateNight.state === "bad", lateNight);
await browser.close();
check("no page errors", problems.length === 0, problems);

// Deleting a member keeps the books.
const { cookie: adminCookie } = await logIn(admin.login, admin.password);
await post("/api/member/delete", { id: cai.id }, { cookie: adminCookie });
const kim = await addMember("kim");
const { orderId: kimOrder } = await startOrder(kim);
await post("/api/member/delete", { id: kim.id }, { cookie: adminCookie });
const lateAnswer = await sendMessage(payAtRazorpay(kimOrder));
check("a payment after the deletion is recorded", lateAnswer.status === 200 && (await readRow(kimOrder)).status === "paid");
const [kept] = await sql`select user_role_id, status from payments where member_id = ${cai.memberId}`;
check("a payment stays after the member is deleted", kept?.status === "paid" && kept.user_role_id === null, kept);

await sql`delete from payments where member_id like ${`P-%-${run}`}`;
await sql`delete from users where id = any(${people}::uuid[])`;
finish();
stopServer();
process.exit();
