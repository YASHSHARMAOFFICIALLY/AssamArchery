"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { ActionButton, Message } from "@/components/account/ui";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { postJson } from "@/lib/api";
import { MIN_PASSWORD_LENGTH } from "@/lib/roles";

const linkStyle = "inline-flex min-h-11 items-center font-heading text-sm font-semibold text-primary underline";

export function ResetPasswordForm() {
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    // The email puts the secret of the link after the "#", which browsers never send to a server.
    const token = window.location.hash.slice(1);
    setIsSaving(true);
    const result = await postJson("/api/reset-password", { token, password });
    setError(result.error ?? "");
    setIsSaved(!result.error);
    setIsSaving(false);
  }

  if (isSaved) {
    return (
      <div className="text-center">
        <Message text="Your new password is saved. Other devices are logged out." />
        <Link href="/login" className={linkStyle}>
          Log in
        </Link>
      </div>
    );
  }
  return (
    <form method="post" onSubmit={handleSubmit} className="grid gap-4">
      <PasswordInput
        id="password"
        name="password"
        label={`New password (at least ${MIN_PASSWORD_LENGTH} characters)`}
        autoComplete="new-password"
        minLength={MIN_PASSWORD_LENGTH}
        maxLength={200}
        required
      />
      <Message text={error} isError />
      <ActionButton type="submit" disabled={isSaving} className="w-full">
        {isSaving ? "Saving..." : "Save new password"}
      </ActionButton>
      <Link href="/forgot-password" className={`${linkStyle} justify-center`}>
        Ask for a new link
      </Link>
    </form>
  );
}
