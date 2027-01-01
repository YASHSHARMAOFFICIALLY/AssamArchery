// Tests the yearly fee against the test database. It starts its own server on port 8798 and plays the part of
// Razorpay itself, so no key and no money is needed. Build first: STATIC_EXPORT=1 npx next build
import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { chromium } from "playwright-core";
import { readDay, yearlyFees } from "../src/lib/fees.ts";
import { isFile, isShown, registrationForms } from "../src/lib/registration.ts";
import worker from "../worker/index.ts";
import { hashPassword } from "../worker/password.ts";
import { readSession } from "../worker/session.ts";
import { accounts, BASE, check, finish, logIn, post, sql } from "./test-helpers.mjs";

const RAZORPAY_PORT = 8797;
const WEBHOOK_SECRET = "test webhook secret";
const PASSWORD = "payment password";
const run = Date.now();

// The stand-in for Razorpay.
const orders = new Map();
let losesNextAnswer = false;
let refusesKeys = false;
let hasBalance = true;
/** Someone else returns the money at the same moment, so our own try is refused. */
let isRefundedElsewhere = false;

function createFakeOrder({ amount, receipt }) {
  const known = [...orders.values()].find((order) => order.receipt === receipt);
  if (known) return known;
  const order = { id: `order_${run}_${orders.size}`, amount, receipt, payments: [] };
  orders.set(order.id, order);
  return order;
}

const listFakePayments = () => [...orders.values()].flatMap(({ payments }) => payments);

/** As at Razorpay: only captured money goes back, once, and only while the account has enough of it. */
function refundAtRazorpay(paymentId, { amount }) {
  const payment = listFakePayments().find(({ id }) => id === paymentId);
  if (!hasBalance) return { error: { code: "BAD_REQUEST_ERROR", description: "Your account does not have enough balance" } };
  if (payment.status !== "captured" || amount !== payment.amount) {
    return { error: { code: "BAD_REQUEST_ERROR", description: "The payment has been fully refunded already" } };
  }
  payment.status = "refunded";
  payment.amount_refunded = amount;
  if (isRefundedElsewhere) return refundAtRazorpay(paymentId, { amount });
  return { id: `rfnd_${paymentId}`, status: "processed" };
}

function answerAsRazorpay(url, body) {
  const refundedId = url.match(/^\/payments\/(.+)\/refund$/)?.[1];
  if (refundedId) return refundAtRazorpay(refundedId, JSON.parse(body));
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
  response.statusCode = losesNextAnswer ? 500 : answer?.error ? 400 : 200;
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

/** Also removes what an earlier run left behind when it stopped halfway. Its open refunds would disturb this run. */
async function removeTestPayers() {
  await sql`delete from payments where order_id ~ '^order_[0-9]{13}_' or member_id ~ '^P-.*-[0-9]{13}$'`;
  await sql`delete from users where email ~ '^pay-.*-[0-9]{13}@example[.]test$'`;
}

await sql`delete from attempts`;
await sql`delete from problems`;
await sql`delete from nightly_runs`;
await removeTestPayers();
const passwordHash = await hashPassword(PASSWORD);
const people = [];

async function addMember(name, role = "archer", status = "active") {
  const email = `pay-${name}-${run}@example.test`;
  // A number comes with the approval.
  const memberId = status === "active" ? `P-${name}-${run}` : null;
  const details = JSON.stringify({ phone: "9876543210", dob: "2000-01-31", playingCategory: "Recurve" });
  const [user] = await sql`
    insert into users (email, full_name, password_hash) values (${email}, ${`Payer ${name}`}, ${passwordHash}) returning id`;
  const [row] = await sql`
    insert into user_roles (user_id, role, status, member_id, details, district_association_id)
    select ${user.id}, ${role}, ${status}, ${memberId}, ${details}::jsonb, id
    from district_associations where name = 'Kamrup' returning id`;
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
check("someone who waits for approval logs in and can pay", (await startOrder(waiting)).amount === yearlyFees.archer * 100);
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
await sendMessage({ ...payment, order_id: `order_forged${run}` }, "guess");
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
const { orderId: devOrder } = await startOrder(dev);
payAtRazorpay(devOrder);
const addProblem = (kind, detail, age = "0 days", solvedAge = null) => sql`
  insert into problems (kind, detail, last_at, solved_at)
  values (${kind}, ${detail}, now() - ${age}::interval, now() - ${solvedAge}::interval)`;
await addProblem("payment-check", `order ${devOrder} Error: no answer`);
await addProblem("payment-check", "order order_other Error: no answer");
// Asked about in vain one night, and settled by a message the next morning.
const { orderId: settledOrder } = await startOrder(await addMember("pam"));
await sendMessage(payAtRazorpay(settledOrder));
await addProblem("payment-check", `order ${settledOrder} Error: no answer`);
// Older than the week in which every order is asked about. Only the one with a line is asked about again.
const lateOrders = {};
for (const name of ["old", "quiet"]) {
  const { orderId } = await startOrder(await addMember(name));
  payAtRazorpay(orderId);
  lateOrders[name] = orderId;
}
await sql`update payments set opened_at = now() - interval '9 days' where order_id = any(${Object.values(lateOrders)}::text[])`;
await addProblem("payment-check", `order ${lateOrders.old} Error: no answer`);
await addProblem("browser-error", "old crash", "31 days");
await addProblem("browser-error", "new crash", "29 days");
await addProblem("files-left", "still open", "200 days");
await addProblem("files-left", "solved long ago", "200 days", "100 days");
await addProblem("publish-failed", "public/members.json: down");
await fetch(`${BASE}/cdn-cgi/handler/scheduled`);
const states = Object.fromEntries((await sql`select detail, solved_at from problems`).map((row) => [row.detail, row.solved_at]));
check("the night closes a payment check that worked now", states[`order ${devOrder} Error: no answer`] !== null);
check("but not one that is still unanswered", states["order order_other Error: no answer"] === null, states);
check("a payment check is closed if a message settled the order", states[`order ${settledOrder} Error: no answer`] !== null, states);
check("an older order with an open line is asked about again, and closed", states[`order ${lateOrders.old} Error: no answer`] !== null, states);
const readStatus = async (orderId) => (await sql`select status from payments where order_id = ${orderId}`)[0].status;
const lateStatuses = `${await readStatus(lateOrders.old)} ${await readStatus(lateOrders.quiet)}`;
check("and its money is found, while other old orders are left alone", lateStatuses === "paid open", lateStatuses);
check("old errors from browsers are deleted, newer ones stay", !("old crash" in states) && states["new crash"] === null, states);
check("an open problem stays, however old", states["still open"] === null, states);
check("a problem solved long ago is deleted", !("solved long ago" in states));
check("and a problem with publishing is closed", states["public/members.json: down"] !== null);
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

// The fee comes before the approval, and goes back if there is none.
const admin = accounts.find(({ roles }) => roles.includes("admin"));
const { cookie: officeCookie } = await logIn(admin.login, admin.password);
const readMember = (id) => fetch(`${BASE}/api/member?id=${id}`, { headers: { cookie: officeCookie } }).then((r) => r.json());
async function decide(person, decision, cookie = officeCookie) {
  const { version } = await readMember(person.id);
  const response = await post("/api/members", { id: person.id, decision, reason: "Test reason", version }, { cookie });
  return { status: response.status, ...await response.json() };
}
const readRole = async (person) => (await sql`select status, member_id from user_roles where id = ${person.id}`)[0];
const readFee = async (person) => (await sql`select status from payments where user_role_id = ${person.id}`)[0]?.status;
async function addPaid(name) {
  const person = await addMember(name, "archer", "pending");
  person.payment = payAtRazorpay((await startOrder(person)).orderId);
  await sendMessage(person.payment);
  return person;
}

const unpaidTry = await decide(waiting, "active");
check("nobody is approved before the fee is paid", unpaidTry.status === 409 && (await readRole(waiting)).status === "pending", unpaidTry);
const ivy = await addPaid("ivy");
const secondTry = await startOrder(ivy);
check("someone who waits cannot pay a second time", !secondTry.orderId, secondTry);
await decide(ivy, "rejected");
check("sending back for correction keeps the fee", (await readEnd(ivy)) === thisYear && (await readFee(ivy)) === "paid");
await sql`update user_roles set status = 'pending' where id = ${ivy.id}`;
const approval = await decide(ivy, "active");
const approvedIvy = await readRole(ivy);
check("a paid person is approved and gets a number", approval.status === 200 && approvedIvy.status === "active" && Boolean(approvedIvy.member_id), approval);
check("and the fee still counts", (await readEnd(ivy)) === thisYear);
const [ivyFee] = await sql`select member_id from payments where user_role_id = ${ivy.id}`;
check("the first fee gets the member number at the approval", ivyFee.member_id === approvedIvy.member_id, ivyFee);
const lateRefusal = await decide(ivy, "refused");
check("an approved member cannot be rejected for good", lateRefusal.status === 409 && (await readFee(ivy)) === "paid", lateRefusal);

const joy = await addPaid("joy");
await sql`update payments set paid_at = paid_at - interval '1 year' where user_role_id = ${joy.id}`;
await sql`update user_roles set paid_until = ${`${year - 1}-12-31`} where id = ${joy.id}`;
await decide(joy, "active");
check("a fee paid last year counts for the year of the approval", (await readEnd(joy)) === thisYear, await readEnd(joy));

const leo = await addPaid("leo");
check("only the office can reject", (await decide(leo, "refused", ana.cookie)).status === 403);
const officer = await addMember("officer", "district_association");
const officerTry = await decide(leo, "refused", officer.cookie);
check("a district officer cannot return money", officerTry.status === 409 && leo.payment.status === "captured", officerTry);
const refusal = await decide(leo, "refused");
check("rejecting sends the whole fee back at once", refusal.status === 200 && !refusal.warning && leo.payment.status === "refunded", refusal);
check("and the website knows", (await readFee(leo)) === "refunded" && (await readEnd(leo)) === null);
const refusedLogin = await logIn(leo.email, PASSWORD);
check("a rejected person reads why", refusedLogin.status === 403 && /not accepted.*Test reason.*returned/.test(refusedLogin.message), refusedLogin);
check("a rejected person cannot pay again", (await start(leo)).status === 401);
check("a rejection cannot be undone", (await decide(leo, "active")).status === 409);

hasBalance = false;
const mia = await addPaid("mia");
const failedRefund = await decide(mia, "refused");
check("a refund that fails is said to the admin", failedRefund.status === 200 && /could not be sent back/.test(failedRefund.warning), failedRefund);
const readRefundProblem = async () => (await sql`select solved_at from problems where kind = 'refund-failed' and strpos(detail, ${mia.payment.id}) > 0`)[0];
// Problems are saved after the answer.
for (let attempt = 0; attempt < 20 && !(await readRefundProblem()); attempt++) {
  await new Promise((resolve) => setTimeout(resolve, 250));
}
check("and stays in the Health tab", (await readRefundProblem())?.solved_at === null);
const unpaidRefusal = await decide(await addMember("una", "archer", "pending"), "refused");
check("the failed refund of one person is not said about another", unpaidRefusal.status === 200 && !unpaidRefusal.warning, unpaidRefusal);

// Razorpay can never return this one, so the office sends the money itself.
const ola = await addPaid("ola");
await decide(ola, "refused");
const findOlaLine = async () => (await sql`select id, solved_at from problems where strpos(detail, ${ola.payment.id}) > 0`)[0];
for (let attempt = 0; attempt < 20 && !(await findOlaLine()); attempt++) {
  await new Promise((resolve) => setTimeout(resolve, 250));
}
const olaLine = { id: (await findOlaLine()).id };
const memberClose = await post("/api/health/returned", olaLine, { cookie: ana.cookie });
check("members cannot close a refund", memberClose.status === 403 && (await readFee(ola)) === "paid", memberClose.status);
const closed = await post("/api/health/returned", olaLine, { cookie: officeCookie });
check("a fee returned by bank transfer can be closed", closed.status === 200 && (await readFee(ola)) === "refunded", closed.status);
check("its line closes, and the year ends", (await findOlaLine()).solved_at !== null && (await readEnd(ola)) === null);
check("it closes only once", (await post("/api/health/returned", olaLine, { cookie: officeCookie })).status === 409);
hasBalance = true;

isRefundedElsewhere = true;
const sam = await addPaid("sam");
const samRefusal = await decide(sam, "refused");
check("two refunds at the same moment raise no alarm", !samRefusal.warning && (await readFee(sam)) === "refunded", samRefusal);
isRefundedElsewhere = false;

// Approved before there was a fee, and sent back once: pays after the new approval, like every member.
const tia = await addMember("tia");
await decide(tia, "rejected");
await sql`update user_roles set status = 'pending' where id = ${tia.id}`;
const tiaStart = await startOrder(tia);
check("someone approved before pays nothing while the office checks", !tiaStart.orderId, tiaStart);
const tiaApproval = await decide(tia, "active");
check("and is approved again without a fee", tiaApproval.status === 200 && Boolean((await startOrder(tia)).orderId), tiaApproval);

// The office deletes someone at the moment they open a payment.
const gone = await addMember("gone", "archer", "pending");
const goneOrder = `order_${run}_gone`;
const opening = sql.transaction([
  sql`select id from user_roles where id = ${gone.id} for update`,
  sql`select pg_sleep(3)`,
  sql`insert into payments (user_role_id, role, amount, key_id, order_id)
      values (${gone.id}, 'archer', 20000, ${keys.RAZORPAY_KEY_ID}, ${goneOrder})`,
]);
await new Promise((resolve) => setTimeout(resolve, 1000));
const goneDeletion = await post("/api/member/delete", { id: gone.id }, { cookie: officeCookie });
await opening;
const [goneFee] = await sql`select refund_due, user_role_id from payments where order_id = ${goneOrder}`;
check("an order opened during the deletion is marked too", goneDeletion.status === 200 && goneFee.refund_due && !goneFee.user_role_id, goneFee);

// Whom the office can decide about.
const listIds = async (status) => {
  const response = await fetch(`${BASE}/api/members?status=${status}&search=${run}`, { headers: { cookie: officeCookie } });
  return (await response.json()).members.map(({ id }) => id);
};
const raj = await addPaid("raj");
const [ready, unpaidNew] = [await listIds("ready"), await listIds("first-fee")];
check("paid people are ready to check", ready.includes(raj.id) && !ready.includes(waiting.id), ready);
check("new people who have not paid are apart", unpaidNew.includes(waiting.id) && !unpaidNew.includes(raj.id), unpaidNew);

// The fee is switched off, and the keys stay.
const quietStorage = { list: async () => ({ objects: [] }), get: async () => null, put: async () => ({ etag: "x" }), delete: async () => {} };
const offEnv = { ...keys, YEARLY_FEE: "off", FILES: quietStorage };
const later = [];
await worker.scheduled(null, offEnv, { waitUntil: (work) => later.push(work) });
await Promise.all(later);
check("refunds go on after the fee was switched off", mia.payment.status === "refunded" && (await readFee(mia)) === "refunded");
const waitingRequest = new Request(BASE, { headers: { cookie: waiting.cookie } });
check("with a fee, someone who waits is logged in", Boolean(await readSession(sql, waitingRequest, true)));
check("without one, they are not", (await readSession(sql, waitingRequest, false)) === null);

// This one pays while the office rejects.
const nia = await addMember("nia", "archer", "pending");
const { orderId: niaOrder } = await startOrder(nia);
await decide(nia, "refused");
const niaPayment = payAtRazorpay(niaOrder);
await fetch(`${BASE}/cdn-cgi/handler/scheduled`);
check("the night tries a failed refund again", mia.payment.status === "refunded" && (await readFee(mia)) === "refunded");
check("and closes the problem", Boolean((await readRefundProblem()).solved_at));
check("money that arrives after the rejection goes back too", niaPayment.status === "refunded" && (await readFee(nia)) === "refunded", niaPayment);

const pia = await addPaid("pia");
const deletion = await post("/api/member/delete", { id: pia.id }, { cookie: officeCookie });
check("deleting someone who waits returns the fee", deletion.status === 200 && pia.payment.status === "refunded", deletion.status);
check("nobody else lost money", [ivy, joy].every(({ payment }) => payment.status === "captured"));

// Who sees receipts.
const readReceipts = (person, cookie) => fetch(`${BASE}/api/payments?id=${person.id}`, { headers: { cookie } });
check("members see only their own receipts", (await readReceipts(ana, ben.cookie)).status === 404);
const { payments } = await readReceipts(ana, ana.cookie).then((r) => r.json());
check("a refund is shown", payments.length === 1 && payments[0].status === "refunded", payments);

// The screens.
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

/** Fills in the shortest form and sends it. "account" fills in what only a new person is asked. */
async function sendFanForm(page, account = {}) {
  const samples = { text: "Some text", textarea: "Some text", phone: "9876543210", date: "2000-01-31", digits4: "12AB" };
  const pixel = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  const photo = { name: "photo.png", mimeType: "image/png", buffer: pixel };
  const fields = registrationForms.fan.flatMap((section) => section.fields);
  const answers = Object.fromEntries(fields.map(({ name, kind, options }) => [name, options?.[0] ?? samples[kind]]));
  await page.getByLabel("You agree to Accept").check();
  await page.getByRole("button", { name: "Accept", exact: true }).click();
  for (const [name, value] of Object.entries(account)) await page.locator(`#${name}`).fill(value);
  for (const field of fields.filter((one) => isShown(one, answers))) {
    const input = page.locator(`[name="${field.name}"]`);
    if (isFile(field)) await input.setInputFiles(photo);
    else if (field.kind === "select") await input.selectOption(answers[field.name]);
    else await input.fill(answers[field.name]);
  }
  await page.getByRole("button", { name: "Submit", exact: true }).click();
}

async function registerFan(page, email) {
  await page.goto(`${BASE}/register/fan`);
  await sendFanForm(page, { fullName: `Payer fan ${run}`, email, password: PASSWORD });
}

/** The payment window itself belongs to Razorpay, so a small one stands in for it. */
async function standInForWindow(page, decidesToClose) {
  await page.exposeFunction("payAtRazorpay", (orderId) => {
    const isClosed = decidesToClose();
    if (!isClosed) payAtRazorpay(orderId);
    return isClosed;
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
}

const newcomer = await browser.newPage({ viewport: { width: 390, height: 844 } });
newcomer.setDefaultTimeout(15_000);
newcomer.on("pageerror", (error) => problems.push(error.message));
await standInForWindow(newcomer, () => false);
const fanEmail = `pay-fan-${run}@example.test`;
await registerFan(newcomer, fanEmail);
await newcomer.waitForURL("**/account");
const fanButton = newcomer.getByRole("button", { name: "Pay ₹100" });
await fanButton.waitFor();
check("after the form, a new person is in the account with the button to pay", true);
people.push((await sql`select id from users where email = ${fanEmail}`)[0].id);
const buttonTop = (await fanButton.boundingBox()).y;
check("on a phone, the button to pay is near the top", buttonTop < 844, buttonTop);
const newcomerProblems = await findAxeProblems(newcomer);
check("that page passes the accessibility rules", newcomerProblems.length === 0, newcomerProblems);
const newcomerOverflow = await newcomer.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check("and fits a phone", newcomerOverflow <= 0, newcomerOverflow);
if (process.env.SHOTS) await newcomer.screenshot({ path: `${process.env.SHOTS}/newcomer-due.png`, fullPage: true });
await fanButton.click();
await newcomer.getByText("Your fee is paid. The association is checking").waitFor();
check("after paying, the person waits for the approval", (await fanButton.count()) === 0);
check("and has no ID card yet", (await newcomer.getByRole("article", { name: "ID card" }).count()) === 0);
if (process.env.SHOTS) await newcomer.screenshot({ path: `${process.env.SHOTS}/newcomer-paid.png`, fullPage: true });

// The same email again, from the public form.
const returning = await browser.newPage({ viewport: { width: 390, height: 844 } });
returning.setDefaultTimeout(15_000);
returning.on("pageerror", (error) => problems.push(error.message));
await registerFan(returning, ivy.email);
await returning.getByText("This form was not saved.").waitFor();
const [{ count: ivyRoles }] = await sql`select count(*)::int from user_roles join users on users.id = user_id where email = ${ivy.email}`;
check("a second role from the public form is not lost silently", ivyRoles === 1 && returning.url().includes("/register/fan"));
const unsavedProblems = await findAxeProblems(returning);
check("that message passes the accessibility rules", unsavedProblems.length === 0, unsavedProblems);
if (process.env.SHOTS) await returning.screenshot({ path: `${process.env.SHOTS}/not-saved.png` });
await returning.getByRole("link", { name: "Add this role to my account" }).click();
await returning.waitForURL("**/register/fan?add-role");
let leaveQuestions = 0;
returning.on("dialog", async (dialog) => {
  leaveQuestions += 1;
  await dialog.accept();
});
await sendFanForm(returning);
await returning.waitForURL("**/account");
check("after adding a role, the browser does not ask whether to leave", leaveQuestions === 0, leaveQuestions);

// The same email and the same role, while the first form still waits.
const readFanForm = async () => {
  const [row] = await sql`
    select details from user_roles join users on users.id = user_id where email = ${fanEmail} and role = 'fan'`;
  return JSON.stringify(row.details);
};
const firstForm = await readFanForm();
await registerFan(returning, fanEmail);
await returning.getByText("This form was not saved.").waitFor();
await returning.getByText("You already registered for this role.").waitFor();
check("a second form for a waiting role is not lost silently", (await readFanForm()) === firstForm);
const repeatedProblems = await findAxeProblems(returning);
check("that message passes the accessibility rules too", repeatedProblems.length === 0, repeatedProblems);
const repeatedOverflow = await returning.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
check("and fits a phone", repeatedOverflow <= 0, repeatedOverflow);
if (process.env.SHOTS) await returning.screenshot({ path: `${process.env.SHOTS}/same-role.png` });
await returning.getByRole("link", { name: "Open my account" }).click();
await returning.waitForURL("**/account");
await returning.close();

const fay = await addMember("fay");
const page = await signIn(fay.email, PASSWORD);
const shoot = (name) => process.env.SHOTS && page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
let closesWindow = true;
await standInForWindow(page, () => closesWindow);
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
const office = await signIn(admin.login, admin.password);
await office.getByRole("button", { name: "Members", exact: true }).click();
await office.getByRole("button", { name: "Fee due", exact: true }).click();
await office.getByLabel("Search members").fill(ana.memberId);
await office.getByText("1 found", { exact: true }).waitFor();
check("the office lists whose fee is due", await office.getByText("Payer ana").isVisible());
await office.getByRole("button", { name: "Open Payer ana" }).click();
await office.getByText("Not paid yet.").waitFor();
check("the office cannot pay for someone", (await office.getByRole("button", { name: /₹/ }).count()) === 0);
const search = async (list, text) => {
  await office.getByRole("button", { name: list, exact: true }).click();
  await office.getByLabel("Search members").fill(text);
  await office.getByText("1 found", { exact: true }).waitFor();
};
await search("New, fee not paid", waiting.email);
await office.getByText("(Waiting for approval, Fee not paid)").waitFor();
await office.getByRole("button", { name: "Open Payer waiting" }).click();
await office.getByText("You can approve this person once the yearly fee is paid.").waitFor();
check("the office cannot approve someone who has not paid", (await office.getByRole("button", { name: "Approve", exact: true }).count()) === 0);
// The fee arrives while the list is on the screen.
const { orderId: waitingOrder } = await startOrder(waiting);
await sendMessage(payAtRazorpay(waitingOrder));
await office.getByRole("button", { name: "Close Payer waiting" }).click();
await office.getByRole("button", { name: "Open Payer waiting" }).click();
const lateApprove = office.getByRole("button", { name: "Approve", exact: true });
const canApprove = await lateApprove.waitFor({ timeout: 5_000 }).then(() => true, () => false);
check("once the fee arrives, opening the person again shows Approve", canApprove);
await search("Ready to check", fanEmail);
await office.getByText("(Waiting for approval, Fee paid)").waitFor();
await office.getByRole("button", { name: `Open Payer fan ${run}` }).click();
await office.getByRole("button", { name: "Approve", exact: true }).waitFor();
if (process.env.SHOTS) await office.screenshot({ path: `${process.env.SHOTS}/office-decide.png`, fullPage: true });
await office.getByRole("button", { name: "Reject and return the fee" }).click();
await office.getByLabel(/rejected for good/).fill("Not from Assam");
const decideProblems = await findAxeProblems(office);
check("the decision passes the accessibility rules", decideProblems.length === 0, decideProblems);
if (process.env.SHOTS) await office.screenshot({ path: `${process.env.SHOTS}/office-reject.png`, fullPage: true });
await office.getByRole("button", { name: "Yes, reject for good" }).click();
await office.getByText(`Payer fan ${run} was rejected.`).waitFor();
const [fanFee] = await sql`select payments.status from payments join user_roles on user_roles.id = user_role_id join users on users.id = user_id where email = ${fanEmail}`;
check("the admin rejects in the browser, and the fee goes back", fanFee.status === "refunded", fanFee);
await newcomer.goto(`${BASE}/account`);
check("the rejected person is signed out", newcomer.url().endsWith("/login"), newcomer.url());
await registerFan(newcomer, fanEmail);
await newcomer.getByText(/not accepted.*Not from Assam/).waitFor();
check("a rejected person who tries again reads the reason", !newcomer.url().endsWith("/account"));
await newcomer.close();
// The Health tab: what works, what does not, and why.
const zoe = await addMember("zoe");
const { orderId: zoeOrder } = await startOrder(zoe);
await sendMessage({ ...payment, id: `pay_${run}_zoe`, order_id: zoeOrder, status: "failed", error_description: "Bank declined", error_reason: "payment_failed" });
await sql`delete from problems where detail in ('still open', 'new crash', 'order order_other Error: no answer')`;
const { cookie: healthCookie } = await logIn(admin.login, admin.password);
const readHealth = (cookie = healthCookie) => fetch(`${BASE}/api/health`, { headers: { cookie } });
check("members cannot see the health of the site", (await readHealth(ana.cookie)).status === 403);
check("visitors neither", (await readHealth("")).status === 401);
const health = await readHealth().then((r) => r.json());
check("all four parts work", health.checks.map(({ state }) => state).join() === "good,good,good,good", health.checks);
const lost = health.problems.find(({ kind }) => kind === "payment-lost");
check("money that fits no membership is listed with its number", lost?.detail.includes("order_x"), health.problems);
const guessed = health.problems.find(({ kind }) => kind === "payment-message");
check("so is a message with a wrong signature, but not one that a stranger made up", guessed?.count === 1, guessed);
await sql`insert into problems (kind, detail, last_at) select 'browser-error', 'flood ' || n, now() + interval '1 hour' from generate_series(1, 120) as n`;
const floodedHealth = await readHealth().then((r) => r.json());
const flooded = floodedHealth.problems;
const [{ count: openCount }] = await sql`select count(*)::int as count from problems where solved_at is null`;
check("a long list says how many there are", floodedHealth.openProblems === openCount && openCount > 100, floodedHealth.openProblems);
await office.goto(`${BASE}/account`);
await office.getByRole("button", { name: /^Website health/ }).click();
await office.getByText(`Showing 100 of ${openCount} open problems`).waitFor();
check("urgent problems stay on top of a long list", flooded.length === 100 && flooded[0].kind.startsWith("payment-"), flooded[0]);
await sql`delete from problems where detail like 'flood %'`;
await addProblem("publish-failed", "public/results.json: down");
check("members cannot publish", (await post("/api/health/publish", {}, { cookie: ana.cookie })).status === 403);
const stopped = health.stoppedPayments.find(({ memberId }) => memberId === zoe.memberId);
check("someone rejected is not listed as able to pay", !health.stoppedPayments.some(({ memberId }) => [nia.id].includes(memberId)));
check("a failed payment is listed with the reason of the bank", stopped?.reason === "Bank declined (payment_failed)", stopped);
const crash = { kind: "browser-error", detail: `Test crash ${run}` };
await Promise.all([1, 2, 3].map(() => post("/api/problem", crash, { cookie: ana.cookie })));
await post("/api/problem", { ...crash, kind: "payment-lost" }, { cookie: ana.cookie });
check("visitors cannot report", (await post("/api/problem", crash)).status === 401);
const counted = (await readHealth().then((r) => r.json())).problems.filter(({ detail }) => detail === crash.detail);
check("the same error is counted, and a browser cannot invent a payment problem", counted.length === 1 && counted[0].count === 3, counted);

hasBalance = false;
await decide(raj, "refused");
hasBalance = true;
await office.goto(`${BASE}/account`);
await office.getByRole("button", { name: /^Website health/ }).click();
await office.getByRole("button", { name: "Returned by bank transfer" }).click();
await office.getByText("Did the person get the full fee back?").waitFor();
const returnedProblems = await findAxeProblems(office);
check("the question about a returned fee passes the accessibility rules", returnedProblems.length === 0, returnedProblems);
if (process.env.SHOTS) await office.screenshot({ path: `${process.env.SHOTS}/returned.png`, fullPage: true });
await office.getByRole("button", { name: "Yes, it is returned" }).click();
await office.getByRole("button", { name: "Returned by bank transfer" }).waitFor({ state: "detached" });
await office.getByText("Did the person get the full fee back?").waitFor({ state: "detached" });
check("the admin closes a fee returned by bank transfer", (await readFee(raj)) === "refunded" && raj.payment.status === "captured");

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
await office.getByRole("button", { name: "Publish everything again" }).click();
await office.getByText("All public pages are written again.").waitFor();
const [republished] = await sql`select solved_at from problems where detail = 'public/results.json: down'`;
check("an admin publishes everything again, which closes the problem", republished.solved_at !== null);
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
const solvedList = (await readHealth().then((r) => r.json())).problems;
check("a solved problem names who solved it", solvedList.some(({ solvedBy }) => Boolean(solvedBy)), solvedList[0]);
const readNight = async () => (await readHealth().then((r) => r.json())).checks.find(({ name }) => name === "Nightly job");
const nights = await sql`delete from nightly_runs returning day, file_count, file_bytes`;
// A site that is older than the first night, one that got the table today, and a new one that nobody used yet.
const [{ applied_at: appliedAt }] = await sql`select applied_at from migrations where name = '014-health.sql'`;
const setApplied = (time) => sql`update migrations set applied_at = ${time} where name = '014-health.sql'`;
const longAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
const [{ id: oldLine }] = await sql`
  insert into activity (action, subject, created_at) values ('Test', ${`night ${run}`}, ${longAgo}) returning id`;
try {
  await setApplied(longAgo);
  const neverRan = await readNight();
  check("a nightly job that never ran is a problem", neverRan.state === "bad", neverRan);
  await setApplied(new Date());
  const firstDay = await readNight();
  check("but not on the first day", firstDay.state === "waiting", firstDay);
} finally {
  await setApplied(appliedAt);
  await sql`delete from activity where id = ${oldLine}`;
}
const [night] = nights;
await sql`insert into nightly_runs (day, file_count, file_bytes) values (${night.day}, ${night.file_count}, ${night.file_bytes})`;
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
const alerts = await sql`select count from problems where kind = 'payment-lost' and detail like ${`%${kimOrder}`}`;
check("and the office is told once", alerts.length === 1 && alerts[0].count === 1, alerts);
const [kept] = await sql`select user_role_id, status from payments where member_id = ${cai.memberId}`;
check("a payment stays after the member is deleted", kept?.status === "paid" && kept.user_role_id === null, kept);

await sql`delete from users where id = any(${people}::uuid[])`;
await removeTestPayers();
finish();
stopServer();
process.exit();
