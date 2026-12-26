"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import type { Member } from "@/components/account/types";
import { ActionButton, Message } from "@/components/account/ui";
import { readRegistration } from "@/components/auth/read-registration";
import { FormField, REMOVED_FILES } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { postForm } from "@/lib/api";
import { isFile, isShown, registrationForms } from "@/lib/registration";
import type { Field, PublicRole } from "@/lib/registration";

type MemberEditFormProps = { member: Member; onSaved: (warning?: string) => void; onCancel: () => void };

/** Lets an admin correct every answer and replace every document of one registration. */
export function MemberEditForm({ member: latest, onSaved, onCancel }: MemberEditFormProps) {
  // As it was when the form opened. A newer copy may arrive while someone types, and the server must
  // still be told what the typed answers were based on.
  const [member] = useState(latest);
  const role = member.role as PublicRole;
  const idPrefix = `${member.id}-`;
  // Only used to decide which follow-up questions to show.
  const [typed, setTyped] = useState<Record<string, unknown>>(member.details);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setIsSaving(true);
    const { answers, files, problem } = await readRegistration(form, role);
    const removedFiles = new FormData(form).getAll(REMOVED_FILES);
    // Lets the server refuse if someone else changed the person since this form was opened.
    const seen = {
      seenDetails: JSON.stringify(member.details),
      seenName: member.fullName,
      seenEmail: member.email,
    };
    const data = { ...answers, ...seen, removedFiles, id: member.id };
    const { error: refusal, warning } = problem
      ? { error: problem }
      : await postForm("/api/member", data, files);
    setIsSaving(false);
    setError(refusal ?? "");
    if (!refusal) onSaved(warning);
  }

  // A saved file only has to be known to exist, so that no new one is demanded.
  const readSaved = (field: Field) => {
    if (isFile(field)) return member.files.includes(field.name) ? "saved" : "";
    return member.details[field.name];
  };

  return (
    <form
      method="post"
      aria-label={`Change ${member.fullName}`}
      onSubmit={handleSubmit}
      onChange={(event) => setTyped(Object.fromEntries(new FormData(event.currentTarget)))}
      className="rounded-[10px] border border-line bg-card p-[15px]"
    >
      <div className="grid gap-4 md:grid-cols-2">
        <Input
          id={`${idPrefix}fullName`}
          name="fullName"
          label="Name"
          defaultValue={member.fullName}
          maxLength={100}
          required
          isMarked
        />
        <Input
          id={`${idPrefix}email`}
          name="email"
          type="email"
          label="Email (used to log in)"
          defaultValue={member.email}
          maxLength={254}
          required
          isMarked
        />
      </div>
      {registrationForms[role].map((section) => (
        <fieldset key={section.title} className="mt-6">
          <legend className="mb-3 text-base/[22px] font-medium text-primary">{section.title}</legend>
          <div className="grid items-start gap-4 md:grid-cols-2 lg:grid-cols-3">
            {section.fields
              .filter((field) => isShown(field, typed))
              .map((field) => (
                <FormField key={field.name} field={field} value={readSaved(field)} idPrefix={idPrefix} />
              ))}
          </div>
        </fieldset>
      ))}
      <p className="mt-5 text-sm text-body">Documents stay as they are unless you choose a new file.</p>
      <Message text={error} isError />
      <div className="flex flex-wrap gap-2">
        <ActionButton type="submit" disabled={isSaving}>
          {isSaving ? "Saving..." : "Save changes"}
        </ActionButton>
        <ActionButton look="plain" onClick={onCancel}>
          Cancel
        </ActionButton>
      </div>
    </form>
  );
}
