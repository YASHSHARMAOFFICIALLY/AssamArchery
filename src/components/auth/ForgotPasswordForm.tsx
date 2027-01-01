"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { ActionButton, Message } from "@/components/account/ui";
import { Input } from "@/components/ui/Input";
import { postJson } from "@/lib/api";

const SENT = "If this email has an account, a link is on its way. It works for one hour. Look in the spam folder too.";

export function ForgotPasswordForm() {
  const [message, setMessage] = useState({ text: "", isError: false });
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setIsSending(true);
    const { error } = await postJson("/api/forgot-password", fields);
    setMessage({ text: error ?? SENT, isError: Boolean(error) });
    setIsSending(false);
  }

  return (
    <form method="post" onSubmit={handleSubmit} className="grid gap-4">
      <Input
        id="email"
        name="email"
        type="email"
        label="Email of your account"
        placeholder="Enter Email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        required
      />
      <Message {...message} />
      <ActionButton look="red" type="submit" disabled={isSending} className="w-full">
        {isSending ? "Sending..." : "Send me a link"}
      </ActionButton>
    </form>
  );
}
