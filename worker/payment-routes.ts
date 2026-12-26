import { canPay, isPaid } from "../src/lib/fees.ts";
import type { PublicRole } from "../src/lib/registration.ts";
import { isOverAttempts } from "./attempts.ts";
import { anyone, forUsers, LOCKED, refuse, reply } from "./http.ts";
import type { Handler, Routes } from "./http.ts";
import { findMember } from "./members.ts";
import { checkOrder, findOpenPayment, listPayments, openPayment, settle } from "./payments.ts";
import { hasPayments, isSignedByRazorpay } from "./razorpay.ts";
import type { RazorpayPayment } from "./razorpay.ts";
import { isId, readFields } from "./request.ts";
import type { SessionUser, Sql } from "./session.ts";

// Per person, every 15 minutes. Each one asks Razorpay.
const MAX_PAYMENT_TRIES = 30;
const MAX_MESSAGE_LENGTH = 100_000;
const NO_PAYMENTS = "Online payment is not open yet.";
const WAITING = "Your bank has not confirmed the payment yet. Do not pay again. Please look here again in a few minutes.";

/** Only their own registration, and only once it is approved. */
async function findPayer(sql: Sql, user: SessionUser, id: unknown) {
  const member = isId(id) ? await findMember(sql, user, id) : null;
  const canBePaid = member?.userId === user.id && member.status === "active" && member.memberId;
  return canBePaid ? member : null;
}

/** Opens a payment. The server chooses the amount, and first looks whether an earlier try went through. */
const startPayment = forUsers(anyone, async ({ request, env, sql }, user) => {
  if (!hasPayments(env)) return refuse(503, NO_PAYMENTS);
  const { id, seenPaidUntil } = await readFields(request);
  const member = await findPayer(sql, user, id);
  if (!member) return refuse(404, "Not found.");
  if (await isOverAttempts(sql, `payment ${user.id}`, MAX_PAYMENT_TRIES)) return refuse(429, LOCKED);

  const open = await findOpenPayment(sql, member.id);
  if (open?.orderId && open.keyId === env.RAZORPAY_KEY_ID) {
    const { isWaiting } = await checkOrder(sql, env, open.orderId);
    if (isWaiting) return refuse(409, WAITING);
  }
  const { paidUntil } = await findMember(sql, user, member.id) ?? member;
  // A payment arrived since the screen was loaded. In November and December the next year could be paid already,
  // so going on would take a second fee that the member did not ask for.
  const isScreenOld = seenPaidUntil !== paidUntil;
  if (isScreenOld || !canPay(paidUntil)) return reply(200, { isPaid: true });

  const { role, memberId } = member as unknown as { role: PublicRole; memberId: string };
  const order = await openPayment(sql, env, { id: member.id, role, memberId });
  const { fullName, email, details } = member;
  return reply(200, {
    isPaid: false,
    keyId: env.RAZORPAY_KEY_ID,
    ...order,
    payer: { name: fullName, email, contact: details.phone ?? "" },
  });
});

/**
 * After the payment window. What the browser says about the payment is not used at all, so there is nothing to
 * forge: the server asks Razorpay.
 */
const confirmPayment = forUsers(anyone, async ({ request, env, sql }, user) => {
  if (!hasPayments(env)) return refuse(503, NO_PAYMENTS);
  const { id } = await readFields(request);
  const member = await findPayer(sql, user, id);
  if (!member) return refuse(404, "Not found.");
  if (await isOverAttempts(sql, `payment ${user.id}`, MAX_PAYMENT_TRIES)) return refuse(429, LOCKED);

  const open = await findOpenPayment(sql, member.id);
  // No open order: the message from Razorpay was faster.
  if (!open?.orderId) return reply(200, { isPaid: isPaid(member.paidUntil) });
  const { isWaiting } = await checkOrder(sql, env, open.orderId);
  const isDone = await findOpenPayment(sql, member.id) === null;
  return reply(200, { isPaid: isDone, message: isWaiting && !isDone ? WAITING : undefined });
});

const showPayments = forUsers(anyone, async ({ url, sql }, user) => {
  const id = url.searchParams.get("id");
  const member = isId(id) ? await findMember(sql, user, id) : null;
  if (!member) return refuse(404, "Not found.");
  return reply(200, { payments: await listPayments(sql, member.id) });
});

/**
 * Razorpay calls this after every payment and refund, also when the member closed the browser. It tries again for
 * 24 hours until it gets a 2xx answer, so a failure of the database is an error here on purpose.
 */
export const receiveMessage: Handler = async ({ request, env, sql }) => {
  if (!hasPayments(env)) return refuse(503, NO_PAYMENTS);
  if (Number(request.headers.get("content-length")) > MAX_MESSAGE_LENGTH) return refuse(413, "Too long.");
  const body = await request.text();
  const signature = request.headers.get("x-razorpay-signature");
  if (!isSignedByRazorpay(body, signature, env.RAZORPAY_WEBHOOK_SECRET)) return refuse(400, "Wrong signature.");

  const { payload } = JSON.parse(body) as { payload?: { payment?: { entity?: RazorpayPayment } } };
  const payment = payload?.payment?.entity;
  if (payment?.order_id) await settle(sql, payment);
  return reply(200, { ok: true });
};

export const paymentRoutes: Routes = {
  "POST /api/payment/start": startPayment,
  "POST /api/payment/confirm": confirmPayment,
  "GET /api/payments": showPayments,
};
