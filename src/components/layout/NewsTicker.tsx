"use client";

import { useSyncExternalStore } from "react";
import type { CSSProperties } from "react";
import { useContent } from "@/lib/site-content";
import type { TickerItem } from "@/lib/types";
import { cn } from "@/lib/utils";

function watchScroll(onScroll: () => void) {
  window.addEventListener("scroll", onScroll, { passive: true });
  return () => window.removeEventListener("scroll", onScroll);
}
const isPageScrolled = () => window.scrollY > 0;
const isServerScrolled = () => false;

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

/** Slides behind the menu while the page is scrolled, and returns at the top. */
export function NewsTicker() {
  const { ticker } = useContent();
  const isScrolled = useSyncExternalStore(watchScroll, isPageScrolled, isServerScrolled);
  // Longer notices get more time, so the reading speed stays the same.
  const letters = ticker.reduce((sum, { text }) => sum + text.length, 0);
  const seconds = Math.max(45, Math.round(letters / 5));
  return (
    <section
      aria-label="Latest notices"
      tabIndex={0}
      className={cn(
        "marquee-window pointer-events-auto overflow-hidden bg-ticker py-2 text-ink transition-all duration-400 ease-in-out",
        isScrolled && "invisible -translate-y-full opacity-0",
      )}
    >
      <div className="marquee-track" style={{ "--marquee-duration": `${seconds}s` } as CSSProperties}>
        <TickerGroup items={ticker} />
        <TickerGroup items={ticker} isCopy />
      </div>
    </section>
  );
}
