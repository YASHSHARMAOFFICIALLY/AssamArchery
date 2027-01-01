"use client";

import Link from "next/link";
import { useState } from "react";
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
  /** For pages most visitors never open: their code loads when someone is about to click, not before. */
  isLoadedOnIntent?: boolean;
};

export function ButtonLink({ href, children, variant = "red", isLoadedOnIntent = false }: ButtonLinkProps) {
  const [canLoad, setCanLoad] = useState(!isLoadedOnIntent);
  const load = () => setCanLoad(true);
  return (
    <Link
      href={href}
      prefetch={canLoad ? null : false}
      onMouseEnter={load}
      onTouchStart={load}
      onFocus={load}
      className={cn(
        "inline-block rounded-button text-center font-heading font-semibold transition-colors duration-200",
        variants[variant],
      )}
    >
      {children}
    </Link>
  );
}
