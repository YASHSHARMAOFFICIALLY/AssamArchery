import { ChevronDown } from "lucide-react";

type SelectProps<Option extends string> = {
  label: string;
  value: Option;
  options: Option[];
  onChange: (value: Option) => void;
};

export function Select<Option extends string>({
  label,
  value,
  options,
  onChange,
}: SelectProps<Option>) {
  return (
    <div className="relative">
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value as Option)}
        className="h-10 appearance-none rounded-lg border border-line bg-field pr-9 pl-4 text-base text-ink md:text-sm"
      >
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
      />
    </div>
  );
}
