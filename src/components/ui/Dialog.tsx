"use client";

import { X } from "lucide-react";
import { useId } from "react";
import type { ReactNode } from "react";

function openDialog(dialog: HTMLDialogElement | null) {
  dialog?.showModal();
}

type DialogProps = {
  title: string;
  /** Called after it closed: by the button, by Escape, or by code. */
  onClose: () => void;
  children: ReactNode;
};

/** A window over the page. The browser keeps the focus inside and gives it back afterwards. */
export function Dialog({ title, onClose, children }: DialogProps) {
  const titleId = useId();
  return (
    <dialog
      ref={openDialog}
      onClose={onClose}
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-30px)] max-w-[900px] rounded-[10px] bg-card text-ink shadow-box backdrop:bg-ink/70 print:hidden"
    >
      <div className="flex max-h-[calc(100dvh-40px)] flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-line py-1.5 pr-1.5 pl-4">
          <h2 id={titleId} className="text-lg/[24px] font-medium text-primary">
            {title}
          </h2>
          <form method="dialog">
            <button aria-label="Close" className="grid size-11 place-items-center rounded text-ink hover:bg-card-gray">
              <X aria-hidden className="size-5" />
            </button>
          </form>
        </div>
        {children}
      </div>
    </dialog>
  );
}
