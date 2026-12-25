import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Tab = {
  name: string;
  /** Shown instead of the name. */
  label?: string;
  content: ReactNode;
};

type TabBarProps = {
  label: string;
  tabs: Omit<Tab, "content">[];
  currentName: string;
  onChoose: (name: string) => void;
};

export function TabBar({ label, tabs, currentName, onChoose }: TabBarProps) {
  return (
    <nav aria-label={label} className="mb-5 flex overflow-x-auto border-b border-line print:hidden">
      {tabs.map((tab) => (
        <button
          key={tab.name}
          type="button"
          aria-current={tab.name === currentName ? "page" : undefined}
          onClick={() => onChoose(tab.name)}
          className={cn(
            "shrink-0 border-b-2 px-4 py-3 font-display text-lg/[22px] tracking-[1px] -outline-offset-3!",
            tab.name === currentName ? "border-primary text-brand-red" : "border-transparent text-primary",
          )}
        >
          {tab.label ?? tab.name}
        </button>
      ))}
    </nav>
  );
}
