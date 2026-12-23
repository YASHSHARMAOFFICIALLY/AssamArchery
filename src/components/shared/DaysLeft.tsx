"use client";

import { useSyncExternalStore } from "react";

const DAY_MS = 24 * 60 * 60 * 1000;
const noSubscription = () => () => {};

function getLabel(isoDate: string) {
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((Date.parse(isoDate) - today) / DAY_MS);
  if (days < 0) return "Concluded";
  if (days === 0) return "Today";
  if (days === 1) return "1 day left";
  return `${days} days left`;
}

/** Counts in the browser, because the page itself is built once and cached. */
export function DaysLeft({ date }: { date: string }) {
  const label = useSyncExternalStore(
    noSubscription,
    () => getLabel(date),
    () => "",
  );
  if (!label) return null;

  return (
    <span className="shrink-0 rounded-[5px] border border-white/20 px-1.5 py-0.5 font-heading text-[13px]/[18px]">
      {label}
    </span>
  );
}
