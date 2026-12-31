"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { fileUrl } from "@/components/account/types";
import type { Me, Member, Status } from "@/components/account/types";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { TermsDialog } from "@/components/auth/TermsDialog";
import { readRegistration } from "@/components/auth/read-registration";
import { useAddRoleSuffix } from "@/components/auth/use-adding-role";
import { FormField, REMOVED_FILES } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { getJson, postForm, postJson } from "@/lib/api";
import { isFile, isShown, listFields, registrationForms } from "@/lib/registration";
import type { Answers, Field, PublicRole, Section } from "@/lib/registration";
import { MIN_PASSWORD_LENGTH, roleSlug } from "@/lib/roles";
import { cn } from "@/lib/utils";

type SavedFile = Pick<Member, "id" | "filesVersion">;

/** What the member already told us in another role, or in a registration that was sent back. */
type Known = {
  fullName: string;
  status: Status | null;
  rejectReason: string | null;
  answers: Answers;
  files: Record<string, SavedFile>;
};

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
  known?: Known;
};

/** A saved document fits only while its kind stays the same. */
const kindOfDocument: Record<string, string> = {
  identityFront: "identityType",
  identityBack: "identityType",
  ageProof: "ageProofType",
  residenceProof: "residenceProofType",
};

/** The saved file for this question, if it can be used again. */
function findSavedFile(known: Known | undefined, name: string, typed: Record<string, unknown>) {
  const kind = kindOfDocument[name];
  if (kind && typed[kind] !== known?.answers[kind]) return undefined;
  return known?.files[name];
}

function UploadCell({ field, savedFile }: { field: Field; savedFile?: SavedFile }) {
  return (
    <div>
      <FormField field={field} value={savedFile && "saved"} />
      {savedFile && (
        <p className="mt-1 text-xs/[18px] text-body">
          Your{" "}
          <a href={fileUrl(savedFile, field.name)} target="_blank" rel="noreferrer" className="text-primary underline">
            saved file<span className="sr-only"> for {field.label}</span>
          </a>{" "}
          is used unless you choose a new one.
        </p>
      )}
    </div>
  );
}

function FormSection({ section, role, typed, hasLogin, known }: FormSectionProps) {
  const shown = section.fields.filter((field) => isShown(field, typed));
  const questions = shown.filter((field) => !isFile(field));
  const uploads = shown.filter(isFile);
  const loginIndex = questions.findIndex(({ name }) => name === lastBeforeLogin(role)) + 1;

  const drawQuestion = (field: Field) => (
    <Cell key={field.name} width={widthOf(field)}>
      <FormField field={field} value={known?.answers[field.name]} />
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
              <UploadCell key={field.name} field={field} savedFile={findSavedFile(known, field.name, typed)} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * A full page load, like target="_top" on the links to the account below. Only the account page may load the
 * payment window, and the browser keeps the rules of the page it loaded last.
 */
const openAccount = () => window.location.replace("/account");
/** Loads the page anew. Otherwise Back and Forward stay in this one, and the browser never asks about typed answers. */
// eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load is the purpose
const openRoles = (suffix: string) => window.location.assign(`/register${suffix}`);

/** What the automatic login found out after the form was sent. */
type LoginResult =
  /** "roleStatus" is the status of the older registration for the same role, if there is one. */
  | { state: "not-saved"; roleStatus?: Status }
  | { state: "failed"; reason: string };

const messageStyle = "mt-5 rounded-[10px] border border-line bg-card px-5 py-10 text-center text-sm/[24px] text-body "
  + "shadow-form outline-none";
const linkStyle = "inline-flex min-h-11 items-center font-semibold text-primary underline";

/** After the login the password is proven, so it can be said openly that this email already had an account. */
function LoginMessage({ result, role }: { result: LoginResult; role: PublicRole }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), []);
  const isUnsaved = result.state === "not-saved";
  const closedMessage = isUnsaved && result.roleStatus && closedMessages[result.roleStatus];
  if (closedMessage) {
    return (
      <div ref={box} role="status" tabIndex={-1} className={messageStyle}>
        <p className="font-heading text-lg/[28px] font-semibold text-primary">This form was not saved.</p>
        <p>
          {closedMessage} You are logged in to your account now. If something in your earlier form is wrong, ask the
          association office to correct it.
        </p>
        <Link href="/account" prefetch={false} target="_top" className={linkStyle}>
          Open my account
        </Link>
      </div>
    );
  }
  return (
    <div ref={box} role="status" tabIndex={-1} className={messageStyle}>
      <p className="font-heading text-lg/[28px] font-semibold text-primary">
        {isUnsaved ? "This form was not saved." : "The form was sent, but you are not logged in."}
      </p>
      <p>
        {isUnsaved
          ? "This email already has an account, and you are logged in to it now. Please add the role from there. "
            + "What we already know is filled in for you."
          : result.reason}
      </p>
      {isUnsaved ? (
        <Link href={`/register/${roleSlug(role)}?add-role`} prefetch={false} target="_top" className={linkStyle}>
          Add this role to my account
        </Link>
      ) : (
        <>
          <p>
            If this email already had an account, your form counts only if it was sent back to you and you used that
            account&apos;s password.
          </p>
          <Link href="/login" prefetch={false} className={linkStyle}>
            Log in
          </Link>
        </>
      )}
    </div>
  );
}

function DoneMessage({ isMember, hasFee }: { isMember: boolean; hasFee: boolean }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    box.current?.focus();
  }, []);

  return (
    <div
      ref={box}
      tabIndex={-1}
      role="status"
      className={messageStyle}
    >
      <p className="font-heading text-lg/[28px] font-semibold text-primary">
        {hasFee
          ? "Thank you. Opening your account..."
          : "Thank you. The association will check your registration."}
      </p>
      {isMember ? (
        <Link href="/account" prefetch={false} target="_top" className="font-semibold text-primary underline">
          See its status in your account
        </Link>
      ) : !hasFee && (
        <p>
          You can log in once it is approved. If this email already had an account, your form counts only if
          it was sent back to you and you used that account&apos;s password. Otherwise log in and add the
          role from your account, or ask the association office.
        </p>
      )}
    </div>
  );
}

/**
 * The browser asks before a refresh, a closed tab, a link or the Back button throws the answers away. It asks only
 * when it leaves the document, so every link to and from this form has target="_top". With a normal link, Next.js
 * would change the page inside the same document, and Back would lose the answers without a question.
 */
function useWarningBeforeLeaving(hasUnsent: boolean) {
  useEffect(() => {
    if (!hasUnsent) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsent]);
}

/**
 * Logs in the person who just sent the form. The server never says that an email was already in use, so this looks
 * whether the saved form is the one just sent: an older one for the same role may still be waiting. Returns null if it is.
 */
async function logInAfterForm(
  role: PublicRole,
  { email, password }: Record<string, unknown>,
  consentAt: string,
): Promise<LoginResult | null> {
  const login = await postJson("/api/login", { login: email, password });
  if (login.error !== undefined) return { state: "failed", reason: login.error };
  const me = await getJson<Me>("/api/me");
  if (me.error !== undefined) return null;
  const saved = me.data.memberships.find((membership) => membership.role === role);
  if (saved?.consentAt === consentAt) return null;
  return { state: "not-saved", roleStatus: saved?.status };
}

type ApplicationFormProps = {
  role: PublicRole;
  /** Set for a member who adds a role. New people also choose an email and a password. */
  known?: Known;
};

function ApplicationForm({ role, known }: ApplicationFormProps) {
  const suffix = useAddRoleSuffix();
  const [typed, setTyped] = useState<Record<string, unknown>>(known?.answers ?? {});
  const [hasConsent, setHasConsent] = useState(false);
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [hasFee, setHasFee] = useState(false);
  const [loginResult, setLoginResult] = useState<LoginResult | null>(null);
  const [hasTyped, setHasTyped] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const isAddingRole = Boolean(known);
  useWarningBeforeLeaving(hasTyped && !isDone);
  // Not in handleSubmit: there, the warning above is still on, and the browser would ask about a saved form.
  useEffect(() => {
    if (isLeaving) openAccount();
  }, [isLeaving]);

  /** The saved files that are neither replaced nor removed. */
  function listReusedFiles(form: HTMLFormElement, files: Record<string, File>) {
    const removed = new FormData(form).getAll(REMOVED_FILES);
    return listFields(role)
      .map(({ name }) => name)
      .filter((name) => !files[name] && !removed.includes(name) && findSavedFile(known, name, typed));
  }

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
    const reusedFiles = listReusedFiles(form, files);
    const data = { ...answers, role, hasConsent, isAddingRole, reusedFiles };
    const result = await postForm<{ hasFee: boolean; consentAt: string }>("/api/register", data, files);
    setIsSending(false);
    if (result.error !== undefined) {
      setError(result.error);
      return;
    }
    setIsDone(true);
    if (!result.data.hasFee) return;
    setHasFee(true);
    // The fee is paid in the account.
    const failedLogin = isAddingRole ? null : await logInAfterForm(role, answers, result.data.consentAt);
    if (failedLogin) setLoginResult(failedLogin);
    else setIsLeaving(true);
  }

  if (loginResult) return <LoginMessage result={loginResult} role={role} />;
  if (isDone) return <DoneMessage isMember={isAddingRole} hasFee={hasFee} />;

  return (
    <>
      {!hasConsent && (
        <TermsDialog
          onAccept={() => setHasConsent(true)}
          onLeave={() => (isAddingRole ? openAccount() : openRoles(suffix))}
        />
      )}
      <form
        method="post"
        onSubmit={handleSubmit}
        onChange={(event) => {
          setTyped(Object.fromEntries(new FormData(event.currentTarget)));
          setHasTyped(true);
        }}
      >
        {known && (
          <div className="mt-4 text-sm/[22px] text-body">
            <p>
              You are adding a role to the account of {known.fullName}. What we already know is filled in. Please
              check it.
            </p>
            {known.rejectReason && (
              <p className="font-semibold text-brand-red-dark">Please correct: {known.rejectReason}</p>
            )}
          </div>
        )}
        {registrationForms[role].map((section, index) => (
          <FormSection
            key={section.title}
            section={section}
            role={role}
            typed={typed}
            hasLogin={index === 0 && !known}
            known={known}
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

const closedMessages: Record<string, string> = {
  pending: "You already registered for this role. Your account shows what happens next.",
  active: "You already have this role.",
  suspended: "This role is suspended. Please contact the association office.",
  refused: "The association did not accept this registration. Please contact the association office.",
};

/** Loads what the member already told us, then opens the form with it. */
function AddRoleForm({ role }: { role: PublicRole }) {
  const [known, setKnown] = useState<Known | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getJson<Known>(`/api/known?role=${role}`).then((result) => {
      if (result.data) setKnown(result.data);
      else setError(result.error);
    });
  }, [role]);

  const closedMessage = known?.status && closedMessages[known.status];
  if (known && !closedMessage) return <ApplicationForm role={role} known={known} />;
  return (
    <div role="status" className="mt-5 text-sm/[24px] text-body">
      <p>{error || closedMessage || "Loading your details..."}</p>
      {(error || closedMessage) && (
        <Link href="/account" prefetch={false} target="_top" className="font-semibold text-primary underline">
          Open my account
        </Link>
      )}
    </div>
  );
}

export function RegisterForm({ role }: { role: PublicRole }) {
  const isAddingRole = Boolean(useAddRoleSuffix());
  return isAddingRole ? <AddRoleForm role={role} /> : <ApplicationForm role={role} />;
}
