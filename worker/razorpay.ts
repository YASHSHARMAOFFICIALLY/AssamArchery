import { createHmac, timingSafeEqual } from "node:crypto";
import type { Env } from "./http.ts";

const RAZORPAY_URL = "https://api.razorpay.com/v1";
const TIMEOUT_MS = 10_000;

/** What Razorpay says about one try to pay an order. */
export type RazorpayPayment = {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: "created" | "authorized" | "captured" | "refunded" | "failed";
  /** When the member paid, in seconds since 1970. */
  created_at: number;
};

type RazorpayKeys = { RAZORPAY_KEY_ID: string; RAZORPAY_KEY_SECRET: string; RAZORPAY_WEBHOOK_SECRET: string };
export type PayingEnv = Env & RazorpayKeys;

/** Fees are off until all three keys exist. Everything then works as before there were fees. */
export function hasPayments(env: Env): env is PayingEnv {
  return Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET && env.RAZORPAY_WEBHOOK_SECRET);
}

async function callRazorpay(env: PayingEnv, path: string, body?: object) {
  const login = btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`);
  const response = await fetch((env.RAZORPAY_URL || RAZORPAY_URL) + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Basic ${login}`, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.ok) return response.json();
  // A failure in front of Razorpay's own servers comes as a web page, not as JSON.
  const answer = await response.json().catch(() => null) as { error?: { code?: string; description?: string } } | null;
  const { code, description } = answer?.error ?? {};
  throw new Error(`Razorpay answered ${response.status}: ${code} ${description}`);
}

type NewOrder = { receipt: string; amount: number; notes: Record<string, string> };

/** Asking again with the same receipt, for example after a lost answer, gives the same order. */
export async function createOrder(env: PayingEnv, { receipt, amount, notes }: NewOrder): Promise<string> {
  const order = await callRazorpay(env, "/orders", {
    amount, currency: "INR", receipt, unique_receipt: true, notes,
  }) as { id: string };
  return order.id;
}

export async function listOrderPayments(env: PayingEnv, orderId: string): Promise<RazorpayPayment[]> {
  const answer = await callRazorpay(env, `/orders/${orderId}/payments`) as { items: RazorpayPayment[] };
  return answer.items;
}

/** Once a payment was captured, an order stays paid and takes no other payment, also after a refund. */
export async function isOrderPaid(env: PayingEnv, orderId: string) {
  const order = await callRazorpay(env, `/orders/${orderId}`) as { status: "created" | "attempted" | "paid" };
  return order.status === "paid";
}

export async function readPayment(env: PayingEnv, paymentId: string) {
  return await callRazorpay(env, `/payments/${paymentId}`) as RazorpayPayment;
}

/** The payments that got money back since then, also only a part of it. */
export async function listRefundedIds(env: PayingEnv, since: Date) {
  const from = Math.floor(since.getTime() / 1000);
  // ponytail: 100 is the most Razorpay gives at once. Read further pages if there are ever more in a week.
  const answer = await callRazorpay(env, `/refunds?count=100&from=${from}`) as { items: { payment_id: string }[] };
  return [...new Set(answer.items.map((refund) => refund.payment_id))];
}

/** Razorpay signs each message with the webhook secret. "body" must be the text exactly as it arrived. */
export function isSignedByRazorpay(body: string, signature: string | null, secret: string) {
  const expected = Buffer.from(createHmac("sha256", secret).update(body).digest("hex"));
  const given = Buffer.from(signature ?? "");
  return given.length === expected.length && timingSafeEqual(given, expected);
}
