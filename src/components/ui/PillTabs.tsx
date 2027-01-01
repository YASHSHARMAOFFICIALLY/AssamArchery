import { cn } from "@/lib/utils";

type PillTabsProps = {
  names: readonly string[];
  chosen: string;
  onChoose: (name: string) => void;
  className?: string;
};

/** A row of large tabs that scrolls sideways when it does not fit. */
export function PillTabs({ names, chosen, onChoose, className }: PillTabsProps) {
  return (
    <div className={cn("flex gap-2.5 overflow-x-auto p-2.5", className)}>
      {names.map((name) => (
        <button
          key={name}
          type="button"
          aria-pressed={name === chosen}
          onClick={() => onChoose(name)}
          className={cn(
            "shrink-0 rounded-[10px] px-3.5 py-2 font-heading text-sm/[24px] font-semibold transition-colors md:px-6 md:py-[13px] md:text-lg/[24px]",
            name === chosen ? "bg-brand-red text-white" : "bg-card-gray text-ink hover:text-brand-red-dark",
          )}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
