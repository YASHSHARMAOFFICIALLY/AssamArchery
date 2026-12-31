import type { PublicRole } from "./registration.ts";

/** Rupees for one calendar year, as the association decided on 26 December 2026. */
export const yearlyFees: Record<PublicRole, number> = {
  archer: 200,
  coach: 400,
  team_official: 300,
  technical_official: 400,
  escort_attendant: 100,
  fan: 100,
  executive_member: 1000,
};

/** Every year ends on 31 December. Members can pay for the next one this many days before, from 1 November. */
export const RENEWAL_DAYS = 61;

const DAY_MS = 24 * 60 * 60 * 1000;
const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });

/** "2027-02-14", the day in India. */
export const readDay = (time = Date.now()) => dayFormat.format(time);

/** The last day is still paid for. */
export const isPaid = (paidUntil: string | null, today = readDay()) => paidUntil !== null && paidUntil >= today;

/** Whether the member should see the button to pay: nothing is paid, or the year ends soon. */
export function canPay(paidUntil: string | null, now = Date.now()) {
  return !isPaid(paidUntil, readDay(now + RENEWAL_DAYS * DAY_MS));
}

type Registration = { status: string; memberId: string | null; paidUntil: string | null };

/**
 * Nobody new is approved before the first fee is paid. Someone with a number was approved before: they are approved
 * again without paying, and then pay like every other member. isReady in worker/payments.ts is the same rule in SQL.
 */
export function mustPayFirst({ status, memberId, paidUntil }: Registration, hasFee: boolean) {
  return hasFee && status === "pending" && !memberId && !paidUntil;
}

/** The last day after paying today. The database counts in the same way in countYears, in worker/payments.ts. */
export function findNextEnd(paidUntil: string | null, today = readDay()) {
  const yearAfterPaid = paidUntil ? Number(paidUntil.slice(0, 4)) + 1 : 0;
  return `${Math.max(yearAfterPaid, Number(today.slice(0, 4)))}-12-31`;
}
