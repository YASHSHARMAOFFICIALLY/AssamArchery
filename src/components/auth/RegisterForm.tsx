"use client";

import { ClipboardList, HeartHandshake, Target, Ticket, UserCheck, Users } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { Input } from "@/components/ui/Input";
import { postJson } from "@/lib/api";
import { MIN_PASSWORD_LENGTH, publicRoles, roleLabels } from "@/lib/roles";

const roleIcons = {
  archer: Target,
  coach: UserCheck,
  team_official: Users,
  technical_official: ClipboardList,
  fan: Ticket,
  escort_attendant: HeartHandshake,
};

function RoleChoice() {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-ink">I am registering as</legend>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {publicRoles.map((role) => {
          const Icon = roleIcons[role];
          return (
            <label
              key={role}
              className="flex cursor-pointer flex-col items-center gap-2 rounded-card border border-line px-3 py-4 text-center has-checked:border-primary has-checked:ring-1 has-checked:ring-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
            >
              <input type="radio" name="role" value={role} required className="sr-only" />
              <Icon aria-hidden className="size-6 text-brand-red" />
              <span className="font-heading text-sm font-semibold text-primary">{roleLabels[role]}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function RegisterForm() {
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isDone, setIsDone] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsSending(true);
    setError("");

    const message = await postJson("/api/register", Object.fromEntries(form));
    setIsSending(false);
    if (message) setError(message);
    else setIsDone(true);
  }

  if (isDone) {
    return (
      <p role="status" className="text-center text-sm/[24px] text-body">
        Thank you. The association will check your registration, and you can log in once it is approved.
        If you already had an account with this email, nothing has changed.
      </p>
    );
  }

  return (
    <form method="post" onSubmit={handleSubmit}>
      <RoleChoice />
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <Input id="fullName" name="fullName" label="Full name" autoComplete="name" maxLength={100} required />
        <Input id="email" name="email" type="email" label="Email" autoComplete="email" maxLength={254} required />
        <PasswordInput
          id="password"
          name="password"
          label={`Password (at least ${MIN_PASSWORD_LENGTH} characters)`}
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          maxLength={200}
          required
        />
      </div>
      <p className="mt-4 text-sm/[22px] text-body">
        We use these details only to check your registration and run your account. If you are under 18,
        a parent or guardian must register for you.
      </p>
      <p role="alert" className="min-h-6 text-sm text-brand-red-dark">
        {error}
      </p>
      <button
        type="submit"
        disabled={isSending}
        className="mt-1 h-11 w-full rounded-[10px] bg-brand-red font-heading text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark disabled:opacity-70"
      >
        {isSending ? "Sending..." : "Register"}
      </button>
    </form>
  );
}
