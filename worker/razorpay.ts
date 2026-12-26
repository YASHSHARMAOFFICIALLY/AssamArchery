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
};

type RazorpayKeys = { RAZORPAY_KEY_ID: string; RAZORPAY_KEY_SECRET: string; RAZORPAY_WEBHOOK_SECRET: string };

/** Fees are off until all three keys exist. Everything then works as before there were fees. */
export function hasPayments(env: Env): env is Env & RazorpayKeys {
  return Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET && env.RAZORPAY_WEBHOOK_SECRET);
}

async function callRazorpay(env: Env, path: string, body?: object) {
  const login = btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`);
  const response = await fetch((env.RAZORPAY_URL || RAZORPAY_URL) + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Basic ${login}`, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const answer = await response.json();
  if (response.ok) return answer;
  const { code, description } = (answer as { error?: { code?: string; description?: string } }).error ?? {};
  throw new Error(`Razorpay answered ${response.status}: ${code} ${description}`);
}

type NewOrder = { receipt: string; amount: number; notes: Record<string, string> };

/** Asking again with the same receipt, for example after a lost answer, gives the same order. */
export async function createOrder(env: Env, { receipt, amount, notes }: NewOrder): Promise<string> {
  const order = await callRazorpay(env, "/orders", {
    amount, currency: "INR", receipt, unique_receipt: true, notes,
  }) as { id: string };
  return order.id;
}

export async function listOrderPayments(env: Env, orderId: string): Promise<RazorpayPayment[]> {
  const answer = await callRazorpay(env, `/orders/${orderId}/payments`) as { items: RazorpayPayment[] };
  return answer.items;
}

/** Razorpay signs each message with the webhook secret. "body" must be the text exactly as it arrived. */
export function isSignedByRazorpay(body: string, signature: string | null, secret: string) {
  const expected = Buffer.from(createHmac("sha256", secret).update(body).digest("hex"));
  const given = Buffer.from(signature ?? "");
  return given.length === expected.length && timingSafeEqual(given, expected);
}
