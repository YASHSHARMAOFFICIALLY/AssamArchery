import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Tab = { name: string; content: ReactNode };

type TabBarProps = { label: string; tabs: Tab[]; currentName: string; onChoose: (name: string) => void };

export function TabBar({ label, tabs, currentName, onChoose }: TabBarProps) {
  return (
    <nav aria-label={label} className="mb-5 flex overflow-x-auto border-b border-line print:hidden">
      {tabs.map(({ name }) => (
        <button
          key={name}
          type="button"
          aria-current={name === currentName ? "page" : undefined}
          onClick={() => onChoose(name)}
          className={cn(
            "min-h-11 shrink-0 border-b-2 px-2 font-heading text-sm font-semibold md:px-4",
            name === currentName ? "border-brand-red text-primary" : "border-transparent text-body",
          )}
        >
          {name}
        </button>
      ))}
    </nav>
  );
}
