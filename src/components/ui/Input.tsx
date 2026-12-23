import type { ComponentProps } from "react";

type InputProps = ComponentProps<"input"> & {
  id: string;
  label: string;
};

export function Input({ id, label, ...props }: InputProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <input
        id={id}
        className="h-11 w-full rounded-lg border border-line bg-card px-3 text-base text-ink disabled:bg-field md:text-sm"
        {...props}
      />
    </div>
  );
}
