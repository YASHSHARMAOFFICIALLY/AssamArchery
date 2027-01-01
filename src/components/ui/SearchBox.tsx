import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

type SearchBoxProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
};

export function SearchBox({ label, value, onChange, placeholder = "Search", className }: SearchBoxProps) {
  return (
    <div className={cn("relative w-full", className ?? "sm:w-[231px]")}>
      <Search
        aria-hidden
        strokeWidth={2.5}
        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink"
      />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-[39px] w-full rounded-lg border border-field-line bg-card pr-3 pl-12 text-base text-ink placeholder:text-muted md:text-sm"
      />
    </div>
  );
}
