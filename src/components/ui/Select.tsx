import { Caret } from "@/components/ui/Caret";
import { cn } from "@/lib/utils";

type SelectProps<Option extends string> = {
  label: string;
  value: Option;
  options: Option[];
  onChange: (value: Option) => void;
  /** Gray boxes belong to the rankings, white ones to every other list. */
  tone?: "white" | "gray";
};

const tones = {
  white: "border-field-line bg-card",
  gray: "border-line bg-field",
};

export function Select<Option extends string>({
  label,
  value,
  options,
  onChange,
  tone = "white",
}: SelectProps<Option>) {
  return (
    <div className="relative w-full sm:w-auto">
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value as Option)}
        className={cn(
          "h-[39px] w-full appearance-none rounded-lg border pr-9 pl-[15px] text-base text-ink md:text-sm",
          tones[tone],
        )}
      >
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
      <Caret className="pointer-events-none absolute top-1/2 right-1.5 size-[22px] -translate-y-1/2" />
    </div>
  );
}
