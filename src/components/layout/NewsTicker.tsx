"use client";

import type { CSSProperties } from "react";
import { useContent } from "@/lib/site-content";
import type { TickerItem } from "@/lib/types";

type TickerGroupProps = { items: TickerItem[]; isCopy?: boolean };

function TickerGroup({ items, isCopy = false }: TickerGroupProps) {
  return (
    <ul aria-hidden={isCopy} className="flex min-w-[100vw] shrink-0 items-center justify-around">
      {items.map((item) => (
        <li key={item.text} className="flex items-center gap-1.5 pr-8 text-[15px]/[21px] whitespace-nowrap">
          <span aria-hidden>•</span>
          {item.isNew && <strong className="text-xs font-bold text-new-label">New :</strong>}
          {item.text}
        </li>
      ))}
    </ul>
  );
}

export function NewsTicker() {
  const { ticker } = useContent();
  // Longer notices get more time, so the reading speed stays the same.
  const letters = ticker.reduce((sum, { text }) => sum + text.length, 0);
  const seconds = Math.max(45, Math.round(letters / 5));
  return (
    <section
      aria-label="Latest notices"
      tabIndex={0}
      className="marquee-window overflow-hidden bg-ticker py-2 text-ink"
    >
      <div className="marquee-track" style={{ "--marquee-duration": `${seconds}s` } as CSSProperties}>
        <TickerGroup items={ticker} />
        <TickerGroup items={ticker} isCopy />
      </div>
    </section>
  );
}
