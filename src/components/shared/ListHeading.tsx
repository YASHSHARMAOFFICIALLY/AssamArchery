import type { ReactNode } from "react";

/** The title of a list with the number of entries, and the search box beside it. */
export function ListHeading({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
      <h2 className="font-heading text-lg/[24px] font-semibold text-primary">
        {title} <span role="status">({count})</span>
      </h2>
      {children}
    </div>
  );
}
