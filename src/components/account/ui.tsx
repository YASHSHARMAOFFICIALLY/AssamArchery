import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

const buttonStyles = {
  main: "bg-primary text-white hover:bg-navy",
  red: "bg-brand-red text-white hover:bg-brand-red-dark",
  plain: "border border-line bg-card text-primary hover:border-primary",
  danger: "border border-line bg-card text-brand-red-dark hover:border-brand-red-dark",
};

type ActionButtonProps = ComponentProps<"button"> & { look?: keyof typeof buttonStyles };

export function ActionButton({ look = "main", className, ...props }: ActionButtonProps) {
  return (
    <button
      type="button"
      className={cn(
        "h-11 rounded-[10px] px-5 font-heading text-sm font-semibold transition-colors disabled:opacity-60",
        buttonStyles[look],
        className,
      )}
      {...props}
    />
  );
}

export function Panel({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-line bg-card p-5 shadow-soft md:p-6">
      <h2 className="font-heading text-lg/[26px] font-bold text-ink">{title}</h2>
      {note && <p className="mt-1 text-sm/[22px] text-body">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Tells the user what happened. Errors are read out at once by screen readers. */
export function Message({ text, isError }: { text: string; isError?: boolean }) {
  return (
    <p
      role={isError ? "alert" : "status"}
      className={cn("min-h-6 text-sm/[24px] font-medium", isError ? "text-brand-red-dark" : "text-primary")}
    >
      {text}
    </p>
  );
}
