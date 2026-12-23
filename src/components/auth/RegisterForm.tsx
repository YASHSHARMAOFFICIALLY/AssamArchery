"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { TermsDialog } from "@/components/auth/TermsDialog";
import { readRegistration } from "@/components/auth/read-registration";
import { useAddRoleSuffix } from "@/components/auth/use-adding-role";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { getJson, postForm } from "@/lib/api";
import { isFile, isShown, registrationForms } from "@/lib/registration";
import type { Field, PublicRole, Section } from "@/lib/registration";
import { MIN_PASSWORD_LENGTH } from "@/lib/roles";
import { cn } from "@/lib/utils";

/** Shares of a row after its 16px gaps. The tenth of a pixel keeps rounding from breaking the row. */
const widths = {
  quarter: "md:w-[calc((100%-16px)/2-0.1px)] lg:w-[calc((100%-48px)/4-0.1px)]",
  third: "md:w-[calc((100%-16px)/2-0.1px)] lg:w-[calc((100%-32px)/3-0.1px)]",
  half: "lg:w-[calc((100%-16px)/2-0.1px)]",
  full: "",
};

function Cell({ width, children }: { width: keyof typeof widths; children: ReactNode }) {
  return <div className={cn("w-full", widths[width])}>{children}</div>;
}

function widthOf({ kind, width }: Field) {
  if (kind === "textarea" || kind === "checks") return "full";
  return width ?? "third";
}

/** Email and password come after this question. Everyone is asked for a phone number. */
const lastBeforeLogin = (role: PublicRole) => (role === "team_official" ? "function" : "phone");

function LoginCells({ role }: { role: PublicRole }) {
  const hasShortRow = role === "team_official" || role === "fan";
  return (
    <>
      <Cell width={role === "team_official" ? "quarter" : "third"}>
        <Input
          id="email"
          name="email"
          type="email"
          label="Email"
          placeholder="Enter Email"
          autoComplete="email"
          maxLength={254}
          required
          isMarked
        />
      </Cell>
      <Cell width={hasShortRow ? "quarter" : "third"}>
        <PasswordInput
          id="password"
          name="password"
          label="Password"
          placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
          autoComplete="new-password"
          minLength={MIN_PASSWORD_LENGTH}
          maxLength={200}
          required
          isMarked
        />
      </Cell>
    </>
  );
}

type FormSectionProps = {
  section: Section;
  role: PublicRole;
  /** The answers so far, which decide the follow-up questions. */
  typed: Record<string, unknown>;
  /** Asks for the name, email and password too. */
  hasLogin: boolean;
};

function FormSection({ section, role, typed, hasLogin }: FormSectionProps) {
  const shown = section.fields.filter((field) => isShown(field, typed));
  const questions = shown.filter((field) => !isFile(field));
  const uploads = shown.filter(isFile);
  const loginIndex = questions.findIndex(({ name }) => name === lastBeforeLogin(role)) + 1;

  const drawQuestion = (field: Field) => (
    <Cell key={field.name} width={widthOf(field)}>
      <FormField field={field} />
    </Cell>
  );

  return (
    <section className="mt-5">
      <h3 className="mb-2 text-base/[22px] font-medium text-ink">{section.title}</h3>
      <div className="grid gap-5 rounded-[10px] border border-line bg-card p-[15px] shadow-form">
        <div className="flex flex-wrap items-start gap-4 empty:hidden">
          {hasLogin && (
            <Cell width="third">
              <Input
                id="fullName"
                name="fullName"
                label="Name"
                placeholder="Enter Name"
                autoComplete="name"
                maxLength={100}
                required
                isMarked
              />
            </Cell>
          )}
          {questions.slice(0, loginIndex).map(drawQuestion)}
          {hasLogin && <LoginCells role={role} />}
          {questions.slice(loginIndex).map(drawQuestion)}
        </div>
        {uploads.length > 0 && (
          <div className="grid items-start gap-4 md:grid-cols-2 lg:grid-cols-4">
            {uploads.map((field) => (
              <FormField key={field.name} field={field} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function DoneMessage({ isMember }: { isMember: boolean }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    box.current?.focus();
  }, []);

  return (
    <div
      ref={box}
      tabIndex={-1}
      role="status"
      className="mt-5 rounded-[10px] border border-line bg-card px-5 py-10 text-center text-sm/[24px] text-body shadow-form outline-none"
    >
      <p className="font-heading text-lg/[28px] font-semibold text-primary">
        Thank you. The association will check your registration.
      </p>
      {isMember ? (
        <Link href="/account" prefetch={false} className="font-semibold text-primary underline">
          See its status in your account
        </Link>
      ) : (
        <p>
          You can log in once it is approved. If this email already had an account, your form counts only if
          it was sent back to you and you used that account&apos;s password. Otherwise log in and add the
          role from your account, or ask the association office.
        </p>
      )}
    </div>
  );
}

export function RegisterForm({ role }: { role: PublicRole }) {
  const router = useRouter();
  const suffix = useAddRoleSuffix();
  const [memberName, setMemberName] = useState("");
  const [typed, setTyped] = useState<Record<string, unknown>>({});
  const [hasConsent, setHasConsent] = useState(false);
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    if (!suffix) return;
    getJson<{ fullName: string }>("/api/me").then(({ data }) => setMemberName(data?.fullName ?? ""));
  }, [suffix]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setIsSending(true);
    setError("");
    const { answers, files, problem } = await readRegistration(form, role);
    if (problem) {
      setIsSending(false);
      setError(problem);
      return;
    }
    const isAddingRole = Boolean(memberName);
    const result = await postForm("/api/register", { ...answers, role, hasConsent, isAddingRole }, files);
    setIsSending(false);
    if (result.error) setError(result.error);
    else setIsDone(true);
  }

  if (isDone) return <DoneMessage isMember={Boolean(memberName)} />;

  return (
    <>
      {!hasConsent && (
        <TermsDialog
          onAccept={() => setHasConsent(true)}
          onLeave={() => router.push(`/register${suffix}`)}
        />
      )}
      <form
        method="post"
        onSubmit={handleSubmit}
        onChange={(event) => setTyped(Object.fromEntries(new FormData(event.currentTarget)))}
      >
        {memberName && <p className="mt-4 text-sm text-body">You are adding a role to the account of {memberName}.</p>}
        {registrationForms[role].map((section, index) => (
          <FormSection
            key={section.title}
            section={section}
            role={role}
            typed={typed}
            hasLogin={index === 0 && !memberName}
          />
        ))}
        <div className="mt-4 flex flex-wrap items-center justify-end gap-4">
          <p role="alert" className="text-sm text-brand-red-dark">
            {error}
          </p>
          <button
            type="submit"
            disabled={isSending}
            className="h-10 rounded bg-primary px-3.5 text-sm font-medium text-white transition-colors duration-300 hover:bg-navy disabled:opacity-70"
          >
            {isSending ? "Sending, please wait..." : "Submit"}
          </button>
        </div>
      </form>
    </>
  );
}
