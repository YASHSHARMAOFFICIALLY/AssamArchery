"use client";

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
  return (
    <section
      aria-label="Latest notices"
      tabIndex={0}
      className="marquee-window overflow-hidden bg-ticker py-2 text-ink"
    >
      <div className="marquee-track [--marquee-duration:45s]">
        <TickerGroup items={ticker} />
        <TickerGroup items={ticker} isCopy />
      </div>
    </section>
  );
}
