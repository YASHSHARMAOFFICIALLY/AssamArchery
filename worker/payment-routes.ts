import { canPay } from "../src/lib/fees.ts";
import { isOverAttempts } from "./attempts.ts";
import { anyone, forUsers, LOCKED, refuse, reply } from "./http.ts";
import type { Handler, Routes } from "./http.ts";
import { findMember } from "./members.ts";
import { checkRegistration, listPayments, openPayment, settle } from "./payments.ts";
import { reportProblem } from "./problems.ts";
import { hasKeys, hasPayments, isSignedByRazorpay } from "./razorpay.ts";
import type { RazorpayPayment } from "./razorpay.ts";
import { isId, readFields, readLimitedText, readRole } from "./request.ts";
import type { SessionUser, Sql } from "./session.ts";

// Per person, every 15 minutes. Each one asks Razorpay.
const MAX_PAYMENT_TRIES = 30;
const MAX_MESSAGE_LENGTH = 100_000;
const NO_PAYMENTS = "Online payment is not open yet.";
const WAITING = "Your bank has not confirmed the payment yet. Do not pay again. Please look here again in a few minutes.";

/** Only their own registration, while it waits for approval or once it is approved. */
async function findPayer(sql: Sql, user: SessionUser, id: unknown) {
  const member = isId(id) ? await findMember(sql, user, id) : null;
  const role = readRole(member?.role);
  const canStillPay = member?.status === "pending" || member?.status === "active";
  if (!member || !role || member.userId !== user.id || !canStillPay) return null;
  const { fullName, email, details } = member;
  return {
    id: String(member.id),
    role,
    memberId: member.memberId as string | null,
    paidUntil: member.paidUntil as string | null,
    contact: { name: fullName, email, contact: details.phone ?? "" },
  };
}

/** The end of the paid time on the member's screen, "2027-12-31", or null if it showed none. */
const readSeenEnd = (value: unknown) => (typeof value === "string" ? value : null);

/** Whether a year was added since the screen was loaded. A refund makes the end earlier, or removes it. */
async function hasNewYear(sql: Sql, user: SessionUser, id: string, seenPaidUntil: string | null) {
  const payer = await findPayer(sql, user, id);
  return (payer?.paidUntil ?? "") > (seenPaidUntil ?? "");
}

/** Opens a payment. The server chooses the amount, and first looks whether an earlier try went through. */
const startPayment = forUsers(anyone, async ({ request, env, sql }, user) => {
  if (!hasPayments(env)) return refuse(503, NO_PAYMENTS);
  const fields = await readFields(request);
  const payer = await findPayer(sql, user, fields.id);
  if (!payer) return refuse(404, "Not found.");
  if (await isOverAttempts(sql, `payment ${user.id}`, MAX_PAYMENT_TRIES)) return refuse(429, LOCKED);

  const { isWaiting } = await checkRegistration(sql, env, payer.id);
  if (isWaiting) return refuse(409, WAITING);

  const seenPaidUntil = readSeenEnd(fields.seenPaidUntil);
  const order = canPay(seenPaidUntil) ? await openPayment(sql, env, payer, seenPaidUntil) : null;
  if (order) return reply(200, { state: "open", keyId: env.RAZORPAY_KEY_ID, ...order, payer: payer.contact });
  const isPaid = await hasNewYear(sql, user, payer.id, seenPaidUntil);
  return reply(200, { state: isPaid ? "paid" : "changed" });
});

/**
 * After the payment window. What the browser says about the payment is not used at all, so there is nothing to
 * forge: the server asks Razorpay.
 */
const confirmPayment = forUsers(anyone, async ({ request, env, sql }, user) => {
  if (!hasKeys(env)) return refuse(503, NO_PAYMENTS);
  const fields = await readFields(request);
  const payer = await findPayer(sql, user, fields.id);
  if (!payer) return refuse(404, "Not found.");
  if (await isOverAttempts(sql, `payment ${user.id}`, MAX_PAYMENT_TRIES)) return refuse(429, LOCKED);

  const { isWaiting } = await checkRegistration(sql, env, payer.id);
  const isPaid = await hasNewYear(sql, user, payer.id, readSeenEnd(fields.seenPaidUntil));
  return reply(200, { isPaid, message: isWaiting && !isPaid ? WAITING : undefined });
});

const showPayments = forUsers(anyone, async ({ url, sql }, user) => {
  const id = url.searchParams.get("id");
  const member = isId(id) ? await findMember(sql, user, id) : null;
  if (!member) return refuse(404, "Not found.");
  return reply(200, { payments: await listPayments(sql, member.id) });
});

const ORDER_FORMAT = /^order_\w{1,60}$/;

function readMessage(body: string) {
  const message = JSON.parse(body) as { payload?: { payment?: { entity?: RazorpayPayment } } } | null;
  return message?.payload?.payment?.entity;
}

/**
 * Whether a message with a wrong signature is worth an alert. Anyone can send one, but only Razorpay and the member
 * who pays know the number of an order.
 */
async function isAboutOurOrder(sql: Sql, body: string) {
  let orderId: unknown;
  try {
    orderId = readMessage(body)?.order_id;
  } catch {
    return false;
  }
  if (typeof orderId !== "string" || !ORDER_FORMAT.test(orderId)) return false;
  const rows = await sql`select 1 from payments where order_id = ${orderId}`;
  return rows.length > 0;
}

/**
 * Razorpay calls this after every payment and refund, also when the member closed the browser. It tries again for
 * 24 hours until it gets a 2xx answer, so a failure of the database is an error here on purpose. It needs only its
 * own secret: money can still arrive or go back after the fee was switched off.
 */
export const receiveMessage: Handler = async ({ request, env, sql }) => {
  if (!env.RAZORPAY_WEBHOOK_SECRET) return refuse(503, NO_PAYMENTS);
  const body = await readLimitedText(request, MAX_MESSAGE_LENGTH);
  if (body === null) return refuse(413, "Too long.");
  const signature = request.headers.get("x-razorpay-signature");
  if (!isSignedByRazorpay(body, signature, env.RAZORPAY_WEBHOOK_SECRET)) {
    if (signature && await isAboutOurOrder(sql, body)) reportProblem("payment-message", "wrong signature");
    return refuse(400, "Wrong signature.");
  }

  const payment = readMessage(body);
  if (payment?.order_id) await settle(sql, payment);
  return reply(200, { ok: true });
};

export const paymentRoutes: Routes = {
  "POST /api/payment/start": startPayment,
  "POST /api/payment/confirm": confirmPayment,
  "GET /api/payments": showPayments,
};
