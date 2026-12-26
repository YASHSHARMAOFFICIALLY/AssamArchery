import { yearlyFees } from "../src/lib/fees.ts";
import type { PublicRole } from "../src/lib/registration.ts";
import type { Env } from "./http.ts";
import { createOrder, listOrderPayments } from "./razorpay.ts";
import type { RazorpayPayment } from "./razorpay.ts";
import type { Sql } from "./session.ts";

/** Razorpay may hear from a bank up to 3 days late. A few days more cover a longer failure on our side. */
const OPEN_DAYS = 7;
const MAX_NIGHTLY = 200;

export type OpenPayment = { id: string; orderId: string | null; keyId: string };

/** The payment this registration has not finished yet, if any. */
export async function findOpenPayment(sql: Sql, userRoleId: string): Promise<OpenPayment | null> {
  const rows = await sql`
    select id, order_id as "orderId", key_id as "keyId"
    from payments where user_role_id = ${userRoleId} and status = 'open'
  `;
  return rows[0] as OpenPayment | undefined ?? null;
}

type Payer = { id: string; role: PublicRole; memberId: string };

/**
 * Gives the open payment of this registration, with an order at Razorpay. The same one is used until it is paid,
 * because Razorpay takes the money for an order only once.
 */
export async function openPayment(sql: Sql, env: Env, { id, role, memberId }: Payer) {
  const amount = yearlyFees[role] * 100;
  const keyId = String(env.RAZORPAY_KEY_ID);
  // An older order with another fee or key. If someone still pays it, it counts.
  await sql`
    update payments set status = 'replaced'
    where user_role_id = ${id} and status = 'open' and (amount <> ${amount} or key_id <> ${keyId})
  `;
  const [payment] = await sql`
    insert into payments (user_role_id, member_id, role, amount, key_id)
    values (${id}, ${memberId}, ${role}, ${amount}, ${keyId})
    on conflict (user_role_id) where status = 'open' do update set opened_at = now()
    returning id, order_id as "orderId"
  `;
  if (payment.orderId) return { orderId: String(payment.orderId), amount };

  const orderId = await createOrder(env, { receipt: payment.id, amount, notes: { memberId, role } });
  await sql`update payments set order_id = ${orderId} where id = ${payment.id}`;
  return { orderId, amount };
}

/**
 * Records that an order was paid. It counts until 31 December of this year, or of the year after the last paid one. Everything that learns about a payment
 * comes through here, in any order and any number of times: only the first call changes something.
 */
async function savePaid(sql: Sql, payment: RazorpayPayment) {
  const rows = await sql`
    with bill as (
      select id, user_role_id from payments
      where order_id = ${payment.order_id} and amount = ${payment.amount} and status in ('open', 'replaced')
      for update
    ), member as (
      update user_roles
      set paid_until = make_date(greatest(
        extract(year from user_roles.paid_until) + 1, extract(year from now() at time zone 'Asia/Kolkata')
      )::int, 12, 31)
      from bill where user_roles.id = bill.user_role_id
      returning user_roles.id, user_roles.paid_until
    )
    update payments
    set status = 'paid', payment_id = ${payment.id}, paid_at = now(),
      valid_until = (select paid_until from member)
    from bill where payments.id = bill.id
    returning payments.id
  `;
  return rows.length > 0;
}

/** Takes back the year of a payment that was returned completely. */
async function saveRefunded(sql: Sql, payment: RazorpayPayment) {
  await sql`
    with bill as (
      update payments set status = 'refunded', payment_id = ${payment.id}
      where order_id = ${payment.order_id} and status <> 'refunded'
      returning id, user_role_id
    )
    update user_roles set paid_until = (
      select max(valid_until) from payments
      where payments.user_role_id = user_roles.id and payments.status = 'paid' and payments.id <> bill.id
    )
    from bill where user_roles.id = bill.user_role_id
  `;
}

/** Saves what Razorpay says about a payment. Never call it with something a browser sent. */
export async function settle(sql: Sql, payment: RazorpayPayment) {
  if (payment.status === "refunded") return saveRefunded(sql, payment);
  if (payment.status !== "captured" || payment.currency !== "INR") return;
  if (await savePaid(sql, payment)) return;
  const [known] = await sql`
    select 1 from payments where order_id = ${payment.order_id} and amount = ${payment.amount}
  `;
  // Someone paid and got nothing for it. The office has to look at it in the Razorpay dashboard.
  if (!known) console.error("payment does not fit any order", payment.id, payment.order_id);
}

/** Asks Razorpay how an order ended. "isWaiting" means that the bank has not confirmed the money yet. */
export async function checkOrder(sql: Sql, env: Env, orderId: string) {
  const payments = await listOrderPayments(env, orderId);
  for (const payment of payments) await settle(sql, payment);
  return { isWaiting: payments.some(({ status }) => status === "authorized") };
}

/** Every night: finds payments whose message never arrived. One failure does not stop the others. */
export async function checkOpenPayments(sql: Sql, env: Env) {
  const orders = await sql`
    select order_id as "orderId" from payments
    where status in ('open', 'replaced') and order_id is not null and key_id = ${env.RAZORPAY_KEY_ID}
      and opened_at > now() - make_interval(days => ${OPEN_DAYS})
    order by opened_at desc limit ${MAX_NIGHTLY}
  `;
  for (const { orderId } of orders) {
    try {
      await checkOrder(sql, env, orderId);
    } catch (error) {
      console.error("payment could not be checked", orderId, String(error));
    }
  }
}

/** Receipts for the member and the office. */
export async function listPayments(sql: Sql, userRoleId: string) {
  return sql`
    select id, payment_id as "paymentId", amount, status, valid_until::text as "validUntil", paid_at as "paidAt"
    from payments where user_role_id = ${userRoleId} and status in ('paid', 'refunded')
    order by paid_at desc nulls last
  `;
}
