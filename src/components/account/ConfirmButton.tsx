"use client";

import { useState } from "react";
import { ActionButton } from "@/components/account/ui";

type ConfirmButtonProps = {
  label: string;
  confirmLabel: string;
  /** Whom or what it is about, for screen readers. */
  subject: string;
  onConfirm: () => void;
};

/** Asks once more before doing something that cannot be undone. */
export function ConfirmButton({ label, confirmLabel, subject, onConfirm }: ConfirmButtonProps) {
  const [isAsking, setIsAsking] = useState(false);
  if (!isAsking) {
    return (
      <ActionButton look="danger" aria-label={`${label} ${subject}`} onClick={() => setIsAsking(true)}>
        {label}
      </ActionButton>
    );
  }
  function confirm() {
    setIsAsking(false);
    onConfirm();
  }
  return (
    <>
      <ActionButton look="danger" autoFocus onClick={confirm}>
        {confirmLabel}
      </ActionButton>
      <ActionButton look="plain" onClick={() => setIsAsking(false)}>
        Cancel
      </ActionButton>
    </>
  );
}
