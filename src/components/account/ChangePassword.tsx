"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { ActionButton, Message, Panel } from "@/components/account/ui";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { postJson } from "@/lib/api";
import { MIN_PASSWORD_LENGTH } from "@/lib/roles";

export function ChangePassword() {
  const [message, setMessage] = useState({ text: "", isError: false });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const { error } = await postJson("/api/password", Object.fromEntries(new FormData(form)));
    if (!error) form.reset();
    setMessage({ text: error ?? "Your password is changed. Other devices are logged out.", isError: Boolean(error) });
  }

  return (
    <Panel title="Change password">
      <form method="post" onSubmit={handleSubmit} className="grid max-w-md gap-4">
        <PasswordInput id="current" name="current" label="Current password" autoComplete="current-password" required />
        <PasswordInput
          id="newPassword"
          name="password"
          label={`New password (at least ${MIN_PASSWORD_LENGTH} characters)`}
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          maxLength={200}
          required
        />
        <Message {...message} />
        <ActionButton type="submit" className="w-fit">
          Change password
        </ActionButton>
      </form>
    </Panel>
  );
}
