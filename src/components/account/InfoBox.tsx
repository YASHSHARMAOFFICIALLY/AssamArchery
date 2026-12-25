import { Target } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A white box with a tinted title strip, as in the member area of the India site. */
export function InfoBox({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="break-inside-avoid rounded-[10px] border border-line bg-card p-[15px] shadow-form print:shadow-none">
      <h3 className="mb-3 flex items-center gap-2 rounded-[7px] bg-primary/10 px-2.5 py-[7px] text-sm/[18px] font-medium text-primary">
        <Target aria-hidden className="size-[18px] shrink-0" />
        {title}
      </h3>
      {children}
    </section>
  );
}

export type Row = { label: string; value: ReactNode };

/** Labels and values. Rows without a value are left out. */
export function InfoRows({ rows, className }: { rows: Row[]; className?: string }) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-2.5 text-[13px]/[17px]", className)}>
      {rows.filter(({ value }) => value).map(({ label, value }) => (
        <div key={label} className="flex gap-3">
          <dt className="w-[140px] shrink-0 font-medium text-ink">{label}</dt>
          <dd className="min-w-0 wrap-anywhere whitespace-pre-line text-body">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
