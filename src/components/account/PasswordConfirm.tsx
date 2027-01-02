import { useId, useState } from "react";
import type { FormEvent } from "react";
import { ActionButton } from "@/components/account/ui";
import { PasswordInput } from "@/components/auth/PasswordInput";

type PasswordConfirmProps = {
  label: string;
  confirmLabel: string;
  /** Whom it is about, for screen readers. */
  subject: string;
  /** Returns whether it worked. If not, the box stays open for another try. */
  onConfirm: (password: string) => Promise<boolean>;
};

/** Like ConfirmButton, for changes that need the admin's own password. */
export function PasswordConfirm({ label, confirmLabel, subject, onConfirm }: PasswordConfirmProps) {
  const id = useId();
  const [isAsking, setIsAsking] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  if (!isAsking) {
    return (
      <ActionButton look="danger" aria-label={`${label} ${subject}`} onClick={() => setIsAsking(true)}>
        {label}
      </ActionButton>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("current"));
    setIsSaving(true);
    const isDone = await onConfirm(password);
    setIsSaving(false);
    if (isDone) setIsAsking(false);
  }

  return (
    <form
      method="post"
      aria-label={`${label} ${subject}`}
      onSubmit={handleSubmit}
      className="flex flex-wrap items-end gap-2"
    >
      <PasswordInput
        id={id}
        name="current"
        label="Your own password"
        autoComplete="current-password"
        autoFocus
        required
      />
      <ActionButton type="submit" look="danger" disabled={isSaving}>
        {confirmLabel}
      </ActionButton>
      <ActionButton look="plain" onClick={() => setIsAsking(false)}>
        Cancel
      </ActionButton>
    </form>
  );
}
