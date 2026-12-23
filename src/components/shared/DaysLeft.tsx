"use client";

import { useSyncExternalStore } from "react";

const DAY_MS = 24 * 60 * 60 * 1000;
const noSubscription = () => () => {};

function getLabel(isoDate: string, lastDay: string) {
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((Date.parse(isoDate) - today) / DAY_MS);
  if (Date.parse(lastDay) < today) return "Concluded";
  if (days < 0) return "Going on";
  if (days === 0) return "Today";
  if (days === 1) return "1 day left";
  return `${days} days left`;
}

/** Counts in the browser, because the page itself is built once and cached. */
export function DaysLeft({ date, lastDay = date }: { date: string; lastDay?: string }) {
  const label = useSyncExternalStore(
    noSubscription,
    () => getLabel(date, lastDay),
    () => "",
  );
  if (!label) return null;

  return (
    <span className="shrink-0 rounded-[5px] border border-white/20 px-1.5 py-0.5 font-heading text-[13px]/[18px]">
      {label}
    </span>
  );
}
