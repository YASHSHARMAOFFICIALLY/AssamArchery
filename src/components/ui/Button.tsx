import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const variants = {
  red: "border-2 border-brand-red bg-brand-red px-[25px] py-[7px] text-[13px]/[17px] text-white shadow-glow hover:border-brand-red-dark hover:bg-brand-red-dark",
  white: "border-2 border-white bg-white px-[25px] py-[7px] text-[13px]/[17px] text-primary hover:text-brand-red",
  outline: "border border-primary px-[30px] py-3 text-sm/[21px] text-primary hover:bg-primary hover:text-white",
};

type ButtonLinkProps = {
  href: string;
  children: ReactNode;
  variant?: keyof typeof variants;
  /** Set to false for pages most visitors never open, so their code is not loaded early. */
  prefetch?: false;
};

export function ButtonLink({ href, children, variant = "red", prefetch }: ButtonLinkProps) {
  return (
    <Link
      href={href}
      prefetch={prefetch}
      className={cn(
        "inline-block rounded-button text-center font-heading font-semibold transition-colors duration-200",
        variants[variant],
      )}
    >
      {children}
    </Link>
  );
}
