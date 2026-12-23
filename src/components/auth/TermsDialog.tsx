"use client";

import { useState } from "react";
import { terms } from "@/data/terms";

function openDialog(dialog: HTMLDialogElement | null) {
  dialog?.showModal();
  dialog?.focus();
}

type TermsDialogProps = { onAccept: () => void; onLeave: () => void };

/** Covers the form until the terms are accepted. Escape leaves the form. */
export function TermsDialog({ onAccept, onLeave }: TermsDialogProps) {
  const [isChecked, setIsChecked] = useState(false);

  return (
    <dialog
      ref={openDialog}
      tabIndex={-1}
      onClose={onLeave}
      aria-labelledby="terms-title"
      className="m-auto w-[calc(100%-30px)] max-w-[900px] rounded-[10px] border-2 border-upload bg-card p-[15px] text-ink shadow-box outline-none! backdrop:bg-ink/70"
    >
      <h2 id="terms-title" className="text-xl/[25px] font-medium text-primary">
        Terms &amp; Conditions
      </h2>
      <div
        tabIndex={0}
        role="region"
        aria-labelledby="terms-title"
        className="mt-3 max-h-[calc(100dvh-220px)] overflow-y-auto overscroll-contain pr-1"
      >
        {terms.map(({ title, points }) => (
          <section key={title} className="mb-3">
            <h3 className="text-base/[24px] font-medium text-primary/80">{title}</h3>
            <ul className="mt-2 list-disc space-y-2.5 pl-[18px] text-sm/[20px] text-body marker:text-primary">
              {points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="border-t border-line bg-card-gray/50 pt-3">
        <label className="flex w-fit items-center gap-3 text-[15px]/[20px]">
          <input
            type="checkbox"
            checked={isChecked}
            onChange={(event) => setIsChecked(event.target.checked)}
            className="size-[18px] shrink-0 accent-primary"
          />
          You agree to Accept our Terms &amp; Conditions
        </label>
        <button
          type="button"
          disabled={!isChecked}
          onClick={onAccept}
          className="mt-2 ml-auto block h-10 rounded bg-primary px-3.5 text-sm font-medium text-white transition-opacity duration-300 disabled:opacity-60"
        >
          Accept
        </button>
      </div>
    </dialog>
  );
}
