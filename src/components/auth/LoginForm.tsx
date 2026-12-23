"use client";

import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { Input } from "@/components/ui/Input";

const CONNECTION_ERROR = "Could not connect. Please check your internet and try again.";

const SERVER_ERROR = "Something went wrong. Please try again.";

/** Returns an error message, or null when the login worked. */
async function sendLogin(login: string, password: string): Promise<string | null> {
  try {
    const response = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ login, password }),
    });
    if (response.ok) return null;
    const body = await response.json().catch(() => null);
    return body?.message ?? SERVER_ERROR;
  } catch {
    return CONNECTION_ERROR;
  }
}

export function LoginForm() {
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isPasswordShown, setIsPasswordShown] = useState(false);
  const EyeIcon = isPasswordShown ? EyeOff : Eye;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsSending(true);
    setError("");

    const message = await sendLogin(String(form.get("login")), String(form.get("password")));
    if (message) {
      setError(message);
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
        <div className="relative">
          <Input
            id="password"
            name="password"
            label="Password"
            placeholder="Enter Password"
            type={isPasswordShown ? "text" : "password"}
            autoComplete="current-password"
            required
          />
          <button
            type="button"
            aria-label={isPasswordShown ? "Hide password" : "Show password"}
            onClick={() => setIsPasswordShown(!isPasswordShown)}
            className="absolute right-0 bottom-0 grid size-11 place-items-center text-muted hover:text-ink"
          >
            <EyeIcon aria-hidden className="size-4" />
          </button>
        </div>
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
