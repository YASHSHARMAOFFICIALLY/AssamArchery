"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { MemberCard } from "@/components/account/MemberCard";
import { RegistrationRecord } from "@/components/account/RegistrationRecord";
import { hasCard } from "@/components/account/types";
import type { Member } from "@/components/account/types";
import { ActionButton } from "@/components/account/ui";
import { Dialog } from "@/components/ui/Dialog";

type PrintPreviewProps = { title: string; onClose: () => void; children: ReactNode };

/**
 * Shows what will be printed. The browser prints a second copy, outside the window, because a
 * window is cut off after the first page. "print-sheet" in globals.css hides everything else.
 */
function PrintPreview({ title, onClose, children }: PrintPreviewProps) {
  return (
    <>
      <Dialog title={title} onClose={onClose}>
        <div tabIndex={0} role="region" aria-label="Preview" className="overflow-y-auto overscroll-contain p-4">
          {children}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 border-t border-line px-4 py-3">
          <p className="text-sm/[20px] text-body">Choose &quot;Save as PDF&quot; as the printer to keep a file.</p>
          <ActionButton onClick={() => window.print()}>Download</ActionButton>
        </div>
      </Dialog>
      {createPortal(<div className="print-sheet print-exact hidden print:block">{children}</div>, document.body)}
    </>
  );
}

const outlineButton =
  "min-h-11 rounded-button border border-primary px-3 text-sm font-medium text-primary transition-colors hover:bg-primary hover:text-white";

/** Buttons that open the ID card and the full profile, ready to print or save. */
export function CardDownloads({ member }: { member: Member }) {
  const [preview, setPreview] = useState<"card" | "profile" | null>(null);
  const close = () => setPreview(null);
  return (
    <div className="print:hidden">
      <p className="mb-3 text-sm/[20px] font-medium text-brand-red">
        Carry your latest ID card, printed in colour, at every archery event.
      </p>
      <div className="flex flex-wrap gap-2.5">
        {hasCard(member) && (
          <button type="button" className={outlineButton} onClick={() => setPreview("card")}>
            Download ID Card
          </button>
        )}
        <button type="button" className={outlineButton} onClick={() => setPreview("profile")}>
          Download Full Profile
        </button>
      </div>
      {preview === "card" && (
        <PrintPreview title="ID Card" onClose={close}>
          <div className="mx-auto w-full max-w-[460px]">
            <MemberCard member={member} />
          </div>
        </PrintPreview>
      )}
      {preview === "profile" && (
        <PrintPreview title="Full Profile" onClose={close}>
          <RegistrationRecord member={member} />
        </PrintPreview>
      )}
    </div>
  );
}
