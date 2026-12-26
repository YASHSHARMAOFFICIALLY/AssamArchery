"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { Input } from "@/components/ui/Input";
import { postJson } from "@/lib/api";
import { roleSlug } from "@/lib/roles";

export function LoginForm() {
  const [error, setError] = useState("");
  const [rejectedRole, setRejectedRole] = useState("");
  const [isSending, setIsSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsSending(true);
    setError("");

    const result = await postJson("/api/login", Object.fromEntries(form));
    if (result.error !== undefined) {
      setError(result.error);
      setRejectedRole(result.rejectedRole ?? "");
      setIsSending(false);
      return;
    }
    // A full page load, so the server checks the new session. Replacing the login page
    // keeps the Back button from returning to it.
    window.location.replace("/account");
  }

  return (
    <form method="post" onSubmit={handleSubmit}>
      <div className="space-y-4">
        <Input
          id="login"
          name="login"
          label="Email / Username"
          placeholder="Enter Email or Username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
        />
        <PasswordInput
          id="password"
          name="password"
          label="Password"
          placeholder="Enter Password"
          autoComplete="current-password"
          required
        />
      </div>
      <Link
        href="/forgot-password"
        className="mt-1 ml-auto block w-fit py-1.5 text-sm text-ink hover:underline"
      >
        Forgot password?
      </Link>
      <p role="alert" className="min-h-6 text-sm text-brand-red-dark">
        {error}
      </p>
      {rejectedRole && (
        <Link
          href={`/register/${roleSlug(rejectedRole)}`}
          target="_top"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-red-dark underline"
        >
          Register again
        </Link>
      )}
      <button
        type="submit"
        disabled={isSending}
        className="mt-1 h-11 w-full rounded-[10px] bg-brand-red font-heading text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark disabled:opacity-70"
      >
        {isSending ? "Logging in..." : "Log in"}
      </button>
    </form>
  );
}
