"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const GAP = "gap";

/** For example 1 2 3 4 5 ... 18, or 1 ... 8 9 10 ... 18. */
function listPages(page: number, count: number) {
  if (count <= 7) return Array.from({ length: count }, (_, index) => index + 1);
  const middle = Math.min(Math.max(page, 4), count - 3);
  const start = middle === 4 ? [1, 2, 3] : [1, GAP];
  const end = middle === count - 3 ? [count - 2, count - 1, count] : [GAP, count];
  return [...start, middle - 1, middle, middle + 1, ...end].filter((item, index, all) => {
    return item === GAP || all.indexOf(item) === index;
  });
}

const pageButton =
  "grid h-8 min-w-8 place-items-center rounded border px-1.5 text-sm/[17px] font-medium disabled:opacity-40";

/** Shows a long list in pages, with numbered buttons below it. */
export function usePages<Item>(items: Item[], pageSize: number) {
  const [chosenPage, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  // A narrower search can leave fewer pages than the one that was open.
  const page = Math.min(chosenPage, pageCount);
  const shown = items.slice((page - 1) * pageSize, page * pageSize);

  const pager = pageCount > 1 && (
    <nav aria-label="Pages" className="mt-[30px] flex flex-wrap items-center justify-center gap-1.5">
      <button
        type="button"
        aria-label="Previous page"
        disabled={page === 1}
        onClick={() => setPage(page - 1)}
        className={cn(pageButton, "border-ink/23 text-ink")}
      >
        <ChevronLeft aria-hidden className="size-4" />
      </button>
      {listPages(page, pageCount).map((item, index) => {
        if (typeof item === "string") {
          return (
            <span key={`${item}${index}`} aria-hidden className="w-8 text-center text-sm text-body">
              ...
            </span>
          );
        }
        const isOpen = item === page;
        return (
          <button
            key={item}
            type="button"
            aria-label={`Page ${item}`}
            aria-current={isOpen ? "page" : undefined}
            onClick={() => setPage(item)}
            className={cn(pageButton, isOpen ? "border-primary bg-lavender text-primary" : "border-ink/23 text-body")}
          >
            {item}
          </button>
        );
      })}
      <button
        type="button"
        aria-label="Next page"
        disabled={page === pageCount}
        onClick={() => setPage(page + 1)}
        className={cn(pageButton, "border-ink/23 text-ink")}
      >
        <ChevronRight aria-hidden className="size-4" />
      </button>
    </nav>
  );
  return { shown, pager };
}
