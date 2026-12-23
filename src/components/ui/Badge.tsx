import type { ReactNode } from "react";

export function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full bg-card px-3 py-1 font-heading text-[10px]/[15px] font-semibold text-ink uppercase">
      {children}
    </span>
  );
}
