"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import type { Member } from "@/components/account/types";
import { ActionButton, Message } from "@/components/account/ui";
import { Dialog } from "@/components/ui/Dialog";
import { FormField } from "@/components/ui/FormField";
import { postForm } from "@/lib/api";
import { listOwnEditableFields, MAX_FILE_MEGABYTES } from "@/lib/registration";
import { shrinkImage } from "@/lib/shrink-image";

type EditPhotoAndCategoryProps = { member: Member; onSaved: (warning?: string) => void; onClose: () => void };

/** The two things an archer may change without asking the association. */
export function EditPhotoAndCategory({ member, onSaved, onClose }: EditPhotoAndCategoryProps) {
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const typed = new FormData(form);
    const chosen = typed.get("photo");
    setIsSaving(true);
    const photo = chosen instanceof File && chosen.size > 0 ? await shrinkImage(chosen) : null;
    const isTooLarge = photo && photo.size > MAX_FILE_MEGABYTES * 1_000_000;
    const data = { id: member.id, playingCategory: typed.get("playingCategory") };
    const result = isTooLarge
      ? { error: `The photo is larger than ${MAX_FILE_MEGABYTES} MB. Please choose a smaller one.` }
      : await postForm("/api/member/own", data, photo ? { photo } : {});
    setIsSaving(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    onSaved("warning" in result ? result.warning : undefined);
    form.closest("dialog")?.close();
  }

  return (
    <Dialog title="Edit Photo & Category" onClose={onClose}>
      <form method="post" onSubmit={handleSubmit} className="grid gap-4 overflow-y-auto p-4">
        <div className="grid items-start gap-4 md:grid-cols-2">
          {listOwnEditableFields().map((field) => {
            const value = field.name === "photo" ? "saved" : member.details[field.name];
            return <FormField key={field.name} field={field} value={value} idPrefix="own-" />;
          })}
        </div>
        <p className="text-sm/[22px] text-body">
          Your saved photo stays unless you choose a new one. Tournaments you are already entered in keep
          your old category.
        </p>
        <Message text={error} isError />
        <ActionButton type="submit" disabled={isSaving} className="w-fit">
          {isSaving ? "Saving..." : "Save changes"}
        </ActionButton>
      </form>
    </Dialog>
  );
}
