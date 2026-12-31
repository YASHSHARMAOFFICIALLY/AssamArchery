import { yearlyFees } from "../src/lib/fees.ts";
import type { PublicRole } from "../src/lib/registration.ts";
import { reportProblem, saveProblemNow, solvePaymentChecks, solveSettledChecks } from "./problems.ts";
import {
  createOrder, createRefund, hasKeys, isOrderPaid, listOrderPayments, listRefundedIds, readPayment,
} from "./razorpay.ts";
import type { Env } from "./http.ts";
import type { PayingEnv, RazorpayPayment } from "./razorpay.ts";
import type { Sql } from "./session.ts";

/** Razorpay may hear from a bank up to 3 days late. A few days more cover a longer failure on our side. */
const OPEN_DAYS = 7;
const MAX_NIGHTLY = 200;
const TOO_MANY_OPEN = "too many open payments";
const DAY_MS = 24 * 60 * 60 * 1000;

export type Payer = { id: string; role: PublicRole; memberId: string | null };

/**
 * A condition on user_roles: the office can decide now, and no first fee is missing. mustPayFirst in src/lib/fees.ts
 * is the same rule.
 */
export const isReady = (sql: Sql, hasFee: boolean) => sql`(
  user_roles.status = 'pending'
  and (not ${hasFee}::boolean or user_roles.member_id is not null or user_roles.paid_until is not null)
)`;

/**
 * Gives the open payment of this registration, with an order at Razorpay. The same one is used until it is paid,
 * because Razorpay takes the money for an order only once. Returns null if the paid time is not the one the member
 * saw: a payment could arrive at this very moment, and going on would take a second fee.
 */
export async function openPayment(sql: Sql, env: PayingEnv, payer: Payer, seenPaidUntil: string | null) {
  const { id, role, memberId } = payer;
  const amount = yearlyFees[role] * 100;
  const keyId = env.RAZORPAY_KEY_ID;
  // An older order with another fee or key. If someone still pays it, it counts.
  await sql`
    update payments set status = 'replaced'
    where user_role_id = ${id} and status = 'open' and (amount <> ${amount} or key_id <> ${keyId})
  `;
  // The lock makes this wait for a payment that is just being saved, and then look at the paid time again.
  const [payment] = await sql`
    insert into payments (user_role_id, member_id, role, amount, key_id)
    select id, member_id, role, ${amount}::integer, ${keyId}::text from user_roles
    where id = ${id} and (status = 'active' or (status = 'pending' and not ${isReady(sql, true)}))
      and paid_until::text is not distinct from ${seenPaidUntil}::text
    for update
    on conflict (user_role_id) where status = 'open' do update set opened_at = now()
    returning id, order_id as "orderId"
  `;
  if (!payment) return null;
  if (payment.orderId) return { orderId: String(payment.orderId), amount };

  const notes = { registration: id, memberId: memberId ?? "not approved yet", role };
  const newOrderId = await createOrder(env, { receipt: payment.id, amount, notes });
  // Of two clicks at the same time, both get the order that was saved first.
  const [{ orderId }] = await sql`
    update payments set order_id = coalesce(order_id, ${newOrderId}) where id = ${payment.id}
    returning order_id as "orderId"
  `;
  return { orderId: String(orderId), amount };
}

/**
 * Counts the years of a registration again from all payments that still stand. A payment counts for the year it was
 * made in, or for the year after the payment before it. So the result does not depend on when or in which order we
 * hear about payments and refunds. Someone who paid in December and was approved in January gets the new year.
 * "registration" is a query that gives the id.
 */
export function countYears(sql: Sql, registration: ReturnType<Sql>) {
  return sql`
    with registration as (${registration}), paid as (
      select payments.id, greatest(
          extract(year from paid_at at time zone 'Asia/Kolkata'),
          extract(year from user_roles.member_since at time zone 'Asia/Kolkata')
        ) as year,
        row_number() over (order by paid_at, payments.id) as place
      from payments
      join registration on registration.id = payments.user_role_id
      join user_roles on user_roles.id = registration.id
      where payments.status = 'paid'
    ), ends as (
      select id, make_date((max(year - place) over (order by place) + place)::int, 12, 31) as day from paid
    ), receipts as (
      update payments set valid_until = ends.day from ends where payments.id = ends.id
    )
    update user_roles set paid_until = (select max(day) from ends)
    from registration where user_roles.id = registration.id
  `;
}

/** Runs one change to an order, then counts the years of its registration again. */
async function changeOrder(sql: Sql, orderId: string, change: ReturnType<Sql>) {
  const [, changed] = await sql.transaction([
    // One change at a time for each registration.
    sql`
      select id from user_roles
      where id = (select user_role_id from payments where order_id = ${orderId}) for update
    `,
    change,
    countYears(sql, sql`select user_role_id as id from payments where order_id = ${orderId}`),
  ]);
  return changed;
}

const describeLost = ({ id, order_id }: RazorpayPayment) => `payment ${id} order ${order_id}`;

/**
 * Records that an order was paid. Only the first call changes something. If the registration was deleted meanwhile,
 * the alert is saved in the same step: later calls find the payment recorded, and would not report it. Money that
 * goes back anyway needs no alert.
 * Returns false for a payment that fits no order of ours.
 */
async function savePaid(sql: Sql, payment: RazorpayPayment) {
  const [saved] = await changeOrder(sql, payment.order_id, sql`
    with saved as (
      update payments
      set status = 'paid', payment_id = ${payment.id}, paid_at = to_timestamp(${payment.created_at})
      where order_id = ${payment.order_id} and amount = ${payment.amount} and status in ('open', 'replaced')
        and not ${payment.id}::text = any(refunded_ids)
      returning user_role_id, refund_due
    ), alert as (
      insert into problems (kind, detail)
      select 'payment-lost', ${describeLost(payment)}::text from saved where user_role_id is null and not refund_due
      on conflict (kind, detail) where solved_at is null do nothing
    )
    select user_role_id is null and not refund_due as "isLost" from saved
  `);
  // The list of problems has it already. This is for the log at Cloudflare.
  if (saved?.isLost) console.error("payment-lost", describeLost(payment));
  if (saved) return true;
  const [known] = await sql`
    select 1 from payments
    where order_id = ${payment.order_id} and (payment_id = ${payment.id} or ${payment.id}::text = any(refunded_ids))
  `;
  return Boolean(known);
}

type Refunded = Pick<RazorpayPayment, "id" | "order_id">;

/**
 * Takes back the year of a payment that was returned completely. Razorpay also returns a second, late try for an
 * order that is already paid. That one is only remembered, so that an older message cannot count it.
 */
async function saveRefunded(sql: Sql, payment: Refunded) {
  await changeOrder(sql, payment.order_id, sql`
    update payments
    set refunded_ids = array_append(refunded_ids, ${payment.id}::text),
      status = case when status = 'paid' and payment_id = ${payment.id} then 'refunded' else status end
    where order_id = ${payment.order_id} and not ${payment.id}::text = any(refunded_ids)
  `);
}

/** Remembers why a try did not work, so the office can tell the member. The order stays open for the next try. */
async function saveFailure(sql: Sql, { order_id, error_description, error_reason }: RazorpayPayment) {
  const reason = [error_description, error_reason && `(${error_reason})`].filter(Boolean).join(" ");
  await sql`
    update payments set last_failure = ${reason.slice(0, 300) || "Razorpay gave no reason."}
    where order_id = ${order_id} and status = 'open'
  `;
}

/** Saves what Razorpay says about a payment. Never call it with something a browser sent. */
export async function settle(sql: Sql, payment: RazorpayPayment) {
  if (payment.status === "refunded") return saveRefunded(sql, payment);
  if (payment.status === "failed") return saveFailure(sql, payment);
  if (payment.status !== "captured" || payment.currency !== "INR") return;
  const isKnown = await savePaid(sql, payment);
  // Someone paid and got nothing for it. The office has to look at it in the Razorpay dashboard.
  if (!isKnown) await saveProblemNow(sql, "payment-lost", describeLost(payment));
}

const findStatus = (payments: RazorpayPayment[], wanted: RazorpayPayment["status"]) => {
  return payments.find(({ status }) => status === wanted);
};

/**
 * Closes an order whose payment was returned before we heard that it was paid. Nobody can pay it any more, so an
 * open one would stop the member from ever paying. A returned late try alone does not end an order: only
 * Razorpay's own status of the order tells the two apart.
 */
async function closeReturnedOrder(sql: Sql, env: PayingEnv, orderId: string) {
  if (!await isOrderPaid(env, orderId)) return;
  // Asked again, because the good payment may have arrived since the first look.
  const payments = await listOrderPayments(env, orderId);
  const returned = findStatus(payments, "refunded");
  if (!returned || findStatus(payments, "captured")) return;
  await sql`
    update payments set status = 'refunded', payment_id = ${returned.id}, paid_at = to_timestamp(${returned.created_at})
    where order_id = ${orderId} and status in ('open', 'replaced')
  `;
}

/** Asks Razorpay how an order ended. "isWaiting" means that the bank has not confirmed the money yet. */
async function checkOrder(sql: Sql, env: PayingEnv, orderId: string) {
  const payments = await listOrderPayments(env, orderId);
  // Razorpay gives the newest first. The reason of the newest failure is the one to keep.
  for (const payment of payments.toReversed()) await settle(sql, payment);
  const isCaptured = Boolean(findStatus(payments, "captured"));
  if (!isCaptured && findStatus(payments, "refunded")) await closeReturnedOrder(sql, env, orderId);
  return { isWaiting: Boolean(findStatus(payments, "authorized")) && !isCaptured };
}

/** Asks about every order of this registration that could still be paid, also one from before a new fee or key. */
export async function checkRegistration(sql: Sql, env: PayingEnv, userRoleId: string) {
  // "rzp_test_..." and "rzp_live_..." do not know each other's orders.
  const orders = await sql`
    select order_id as "orderId", key_id as "keyId" from payments
    where user_role_id = ${userRoleId} and order_id is not null
      and split_part(key_id, '_', 2) = split_part(${env.RAZORPAY_KEY_ID}, '_', 2)
      and (status = 'open' or (status = 'replaced' and opened_at > now() - make_interval(days => ${OPEN_DAYS})))
  `;
  let isAnyWaiting = false;
  for (const { orderId, keyId } of orders) {
    try {
      const { isWaiting } = await checkOrder(sql, env, orderId);
      isAnyWaiting ||= isWaiting;
    } catch (error) {
      // The new key may belong to another Razorpay account, which does not have the older order.
      if (keyId === env.RAZORPAY_KEY_ID) throw error;
      reportProblem("payment-check", "older order", orderId, error);
    }
  }
  return { isWaiting: isAnyWaiting };
}

/**
 * Asks about the orders of the last days. An older one is asked about for as long as the Health tab has a line about
 * it: money may still be missing, and the line can only close when Razorpay answers.
 */
async function checkOpenOrders(sql: Sql, env: PayingEnv) {
  const orders = await sql`
    update payments set checked_at = now()
    where id in (
      select id from payments
      where status in ('open', 'replaced') and order_id is not null
        and split_part(key_id, '_', 2) = split_part(${env.RAZORPAY_KEY_ID}, '_', 2)
        and (opened_at > now() - make_interval(days => ${OPEN_DAYS}) or exists (
          select 1 from problems
          where kind = 'payment-check' and solved_at is null and strpos(detail, 'order ' || order_id || ' ') > 0
        ))
      order by checked_at nulls first, opened_at limit ${MAX_NIGHTLY}
    )
    returning order_id as "orderId"
  `;
  const answered: string[] = [];
  if (orders.length === MAX_NIGHTLY) reportProblem("payment-check", `${TOO_MANY_OPEN} for one night, the rest waits`);
  else answered.push(TOO_MANY_OPEN);
  for (const { orderId } of orders) {
    try {
      await checkOrder(sql, env, orderId);
      answered.push(`order ${orderId} `);
    } catch (error) {
      reportProblem("payment-check", "order", orderId, error);
    }
  }
  await solvePaymentChecks(sql, answered);
}

/** Like the orders: a refund that is no longer on the list of Razorpay is asked about while a line is open. */
async function checkRefunds(sql: Sql, env: PayingEnv) {
  const refundedIds = await listRefundedIds(env, new Date(Date.now() - OPEN_DAYS * DAY_MS));
  const payments = await sql`
    select payment_id as "paymentId" from payments
    where status = 'paid' and (payment_id = any(${refundedIds}::text[]) or exists (
      select 1 from problems
      where kind = 'payment-check' and solved_at is null and strpos(detail, 'refund of ' || payment_id || ' ') > 0
    ))
  `;
  const answered: string[] = [];
  for (const { paymentId } of payments) {
    try {
      await settle(sql, await readPayment(env, paymentId));
      answered.push(`refund of ${paymentId} `);
    } catch (error) {
      reportProblem("payment-check", "refund of", paymentId, error);
    }
  }
  await solvePaymentChecks(sql, answered);
}

/** Asks first: an earlier try may have worked although its answer was lost, or the office was faster. */
async function returnPayment(sql: Sql, env: PayingEnv, paymentId: string) {
  const payment = await readPayment(env, paymentId);
  const rest = payment.amount - (payment.amount_refunded ?? 0);
  if (payment.status === "captured" && rest > 0) {
    try {
      await createRefund(env, paymentId, rest);
    } catch (error) {
      // Someone else may have sent it back at the same moment.
      const { status } = await readPayment(env, paymentId);
      if (status !== "refunded") throw error;
    }
  }
  await settle(sql, { ...payment, status: "refunded" });
}

const REFUND_FAILED = "A fee could not be sent back yet. It is tried again every night. The Health tab has the reason.";

/**
 * Sends back fees that are due: of people who were refused for good, or deleted before they were approved. After a
 * decision only the fees of that person, and at night all of them. "ids" is a query that gives the rows of payments.
 * Safe to run at any time. Returns a warning if one did not work.
 */
export async function returnFees(sql: Sql, env: Env, ids = sql`select id from payments`) {
  const payments = await sql`
    select payment_id as "paymentId" from payments
    where refund_due and status = 'paid' and id in (${ids})
    order by paid_at
  `;
  const returned: string[] = [];
  for (const { paymentId } of payments) {
    try {
      if (!hasKeys(env)) throw new Error("The Razorpay keys are missing.");
      await returnPayment(sql, env, paymentId);
      returned.push(`refund of ${paymentId} `);
    } catch (error) {
      reportProblem("refund-failed", "refund of", paymentId, error);
    }
  }
  await solvePaymentChecks(sql, returned);
  return returned.length < payments.length ? REFUND_FAILED : undefined;
}

/**
 * For a fee that Razorpay cannot return, for example after 6 months: the office sent the money by bank transfer.
 * "problemId" is the line about it in the Health tab. Returns the payment number, or null if nothing is due.
 */
export async function closeReturnedFee(sql: Sql, problemId: string) {
  const [payment] = await sql`
    select payments.payment_id as id, payments.order_id
    from payments join problems on strpos(problems.detail, 'refund of ' || payments.payment_id || ' ') > 0
    where problems.id = ${problemId} and problems.kind = 'refund-failed'
      and payments.refund_due and payments.status = 'paid'
  `;
  if (!payment) return null;
  await saveRefunded(sql, payment as Refunded);
  await solvePaymentChecks(sql, [`refund of ${payment.id} `]);
  return String(payment.id);
}

/** Every night: finds payments and refunds whose message never arrived. One failure does not stop the others. */
export async function checkPayments(sql: Sql, env: PayingEnv) {
  await solveSettledChecks(sql);
  await checkOpenOrders(sql, env);
  await checkRefunds(sql, env);
}

/** Receipts for the member and the office. */
export async function listPayments(sql: Sql, userRoleId: string) {
  return sql`
    select id, payment_id as "paymentId", amount, status, valid_until::text as "validUntil", paid_at as "paidAt"
    from payments where user_role_id = ${userRoleId} and status in ('paid', 'refunded')
    order by paid_at desc nulls last
  `;
}
