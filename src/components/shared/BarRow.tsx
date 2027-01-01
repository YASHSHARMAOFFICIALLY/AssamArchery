import Image from "next/image";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type BarIcon = "bow" | "target";

type BarContentProps = {
  icon: BarIcon;
  title: string;
  /** A small line above the title, for example the age group of a record. */
  eyebrow?: string;
  /** A small label at the right end, for example the level of a tournament. */
  tag?: string;
  /** The mark at the right end, such as an arrow. */
  children?: ReactNode;
};

/** What stands inside a "bar-row": an icon, a title and what belongs at the right end. */
export function BarContent({ icon, title, eyebrow, tag, children }: BarContentProps) {
  return (
    <>
      <Image src={`/images/pages/${icon}.svg`} alt="" width={22} height={22} className="size-[22px] shrink-0" />
      <span className="min-w-0 flex-1 font-heading text-sm/[22px] wrap-anywhere">
        {eyebrow && <span className="block font-medium text-body">{eyebrow}</span>}
        <span className={cn("block", eyebrow ? "text-ink" : "font-medium text-body group-hover:text-primary")}>
          {title}
        </span>
      </span>
      {tag && (
        <span className="shrink-0 rounded border border-primary/18 bg-primary/7 px-2.5 py-[3px] font-heading text-[11px]/[20px] font-semibold text-primary">
          {tag}
        </span>
      )}
      {children}
    </>
  );
}

export const barPadding = "flex min-h-12 items-center gap-[15px] px-[15px] py-3";
