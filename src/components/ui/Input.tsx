import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const labelStyle = "mb-2 block text-sm/[18px] font-medium text-field-label";
export const boxStyle =
  "h-10 w-full rounded-lg border border-field-line bg-card px-[15px] text-base text-ink placeholder:text-muted disabled:bg-field user-invalid:border-brand-red md:text-sm";
/** Added to the label of a question that must be answered. */
export const requiredMark = "after:ml-0.5 after:text-brand-red after:content-['*']";

type InputProps = ComponentProps<"input"> & {
  id: string;
  label: string;
  /** Shows a red star when the field is required. */
  isMarked?: boolean;
};

export function Input({ id, label, isMarked, ...props }: InputProps) {
  return (
    <div>
      <label htmlFor={id} className={cn(labelStyle, isMarked && props.required && requiredMark)}>
        {label}
      </label>
      <input id={id} className={boxStyle} {...props} />
    </div>
  );
}
