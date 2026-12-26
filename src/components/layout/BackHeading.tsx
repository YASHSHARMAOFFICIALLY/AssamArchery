import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type BackHeadingProps = { title: string; href: string; isCentered?: boolean };

/**
 * A page heading with an arrow that leads one step back. The arrow loads a whole page: only then does the browser
 * ask before a half-filled form is lost. See useWarningBeforeLeaving.
 */
export function BackHeading({ title, href, isCentered }: BackHeadingProps) {
  return (
    <div className={cn("flex items-center gap-1.5", isCentered && "justify-center")}>
      <Link
        href={href}
        target="_top"
        aria-label="Go back"
        className="-ml-2.5 grid size-10 shrink-0 place-items-center text-ink transition-transform duration-300 hover:-translate-x-1"
      >
        <ArrowLeft aria-hidden className="size-5" />
      </Link>
      <h2 className={cn("font-heading text-ink", isCentered ? "text-[22px]/[28px] font-semibold" : "text-[17px]/[22px]")}>
        {title}
      </h2>
    </div>
  );
}
