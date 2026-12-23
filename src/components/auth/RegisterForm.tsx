"use client";

import { ClipboardList, HeartHandshake, Target, Ticket, UserCheck, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { getJson, postForm } from "@/lib/api";
import { isFile, isShown, listFields, MAX_FILE_MEGABYTES, registrationForms } from "@/lib/registration";
import type { PublicRole } from "@/lib/registration";
import { MIN_PASSWORD_LENGTH, publicRoles, roleLabels } from "@/lib/roles";
import { shrinkImage } from "@/lib/shrink-image";

const roleIcons = {
  archer: Target,
  coach: UserCheck,
  team_official: Users,
  technical_official: ClipboardList,
  fan: Ticket,
  escort_attendant: HeartHandshake,
};

/** The account page adds this to the address. */
const ADD_ROLE = "?add-role";

const readKept = (value: unknown) => (typeof value === "string" ? value : "");

function RoleChoice({ onChoose }: { onChoose: (role: PublicRole) => void }) {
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
              <input
                type="radio"
                name="role"
                value={role}
                required
                onChange={() => onChoose(role)}
                className="sr-only"
              />
              <Icon aria-hidden className="size-6 text-brand-red" />
              <span className="font-heading text-sm font-semibold text-primary">{roleLabels[role]}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function AccountFields() {
  return (
    <FormSection title="Login details">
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
    </FormSection>
  );
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="border-b border-line pb-2 font-heading text-base font-semibold text-primary">{title}</h2>
      <div className="mt-4 grid items-start gap-4 md:grid-cols-2">{children}</div>
    </section>
  );
}

/** Sorts what was typed into plain answers and files. Phone photos are made smaller first. */
async function readForm(form: HTMLFormElement, role: PublicRole, isAddingRole: boolean) {
  const entries = new FormData(form);
  const answers: Record<string, unknown> = Object.fromEntries(
    [...entries].filter(([, value]) => typeof value === "string"),
  );
  answers.hasConsent = entries.has("hasConsent");
  answers.isAddingRole = isAddingRole;
  const files: Record<string, File> = {};
  for (const field of listFields(role)) {
    if (field.kind === "checks") answers[field.name] = entries.getAll(field.name);
    const value = entries.get(field.name);
    if (isFile(field) && value instanceof File && value.size > 0) files[field.name] = await shrinkImage(value);
  }
  return { answers, files };
}

export function RegisterForm() {
  const [role, setRole] = useState<PublicRole | null>(null);
  const [memberName, setMemberName] = useState("");
  // Only used to decide which follow-up questions to show.
  const [typed, setTyped] = useState<Record<string, unknown>>({});
  // Answers given before the role was changed, to fill in the questions both forms share.
  const [kept, setKept] = useState<Record<string, unknown>>({});
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const doneMessage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.location.search !== ADD_ROLE) return;
    getJson<{ fullName: string }>("/api/me").then(({ data }) => setMemberName(data?.fullName ?? ""));
  }, []);

  useEffect(() => {
    if (isDone) doneMessage.current?.focus();
  }, [isDone]);

  function chooseRole(newRole: PublicRole) {
    setKept({ ...kept, ...typed });
    setRole(newRole);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!role) return;
    const form = event.currentTarget;
    setIsSending(true);
    setError("");
    const { answers, files } = await readForm(form, role, Boolean(memberName));
    const tooLarge = listFields(role).find(({ name }) => files[name]?.size > MAX_FILE_MEGABYTES * 1_000_000);
    if (tooLarge) {
      setIsSending(false);
      setError(`${tooLarge.label} is larger than ${MAX_FILE_MEGABYTES} MB. Please choose a smaller file.`);
      return;
    }
    const result = await postForm("/api/register", answers, files);
    setIsSending(false);
    if (result.error) setError(result.error);
    else setIsDone(true);
  }

  if (isDone) {
    return (
      <div ref={doneMessage} tabIndex={-1} role="status" className="text-center text-sm/[24px] text-body outline-none">
        <p>Thank you. The association will check your registration.</p>
        {memberName ? (
          <Link href="/account" prefetch={false} className="font-semibold text-primary underline">
            See its status in your account
          </Link>
        ) : (
          <p>
            You can log in once it is approved. If you already had an account with this email, nothing has
            changed: log in and add the role from your account.
          </p>
        )}
      </div>
    );
  }

  return (
    <form
      method="post"
      onSubmit={handleSubmit}
      onChange={(event) => setTyped(Object.fromEntries(new FormData(event.currentTarget)))}
    >
      {memberName && <p className="mb-4 text-sm text-body">You are adding a role to the account of {memberName}.</p>}
      <RoleChoice onChoose={chooseRole} />
      {role && (
        <>
          {!memberName && <AccountFields />}
          {registrationForms[role].map((section) => (
            <FormSection key={`${role} ${section.title}`} title={section.title}>
              {section.fields
                .filter((field) => isShown(field, typed))
                .map((field) => (
                  <FormField key={field.name} field={field} value={readKept(kept[field.name])} />
                ))}
            </FormSection>
          ))}
          <label className="mt-7 flex items-start gap-3 text-sm/[22px] text-ink">
            <input type="checkbox" name="hasConsent" required className="mt-1 size-4 shrink-0 accent-primary" />
            <span>
              The details are true, and the association may store and use them to check my registration and
              run my membership. My name, role, district and member ID may appear in the public lists on this
              website, unless I am under 18. If I am under 18, my parent or guardian is filling in this form and agrees.
            </span>
          </label>
          <p role="alert" className="mt-2 min-h-6 text-sm text-brand-red-dark">
            {error}
          </p>
          <button
            type="submit"
            disabled={isSending}
            className="mt-1 h-11 w-full rounded-[10px] bg-brand-red font-heading text-sm font-semibold text-white transition-colors hover:bg-brand-red-dark disabled:opacity-70"
          >
            {isSending ? "Sending, please wait..." : "Register"}
          </button>
        </>
      )}
    </form>
  );
}
