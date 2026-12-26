import type { PublicRole } from "./registration.ts";

/** Rupees for one year, as the association decided on 26 December 2026. */
export const yearlyFees: Record<PublicRole, number> = {
  archer: 200,
  coach: 400,
  team_official: 300,
  technical_official: 400,
  escort_attendant: 100,
  fan: 100,
};

/** Members can pay for the next year this many days before the current one ends. */
export const RENEWAL_DAYS = 60;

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
