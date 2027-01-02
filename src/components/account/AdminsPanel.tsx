"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { PasswordConfirm } from "@/components/account/PasswordConfirm";
import { useRefresh, useServerData } from "@/components/account/queries";
import type { Status } from "@/components/account/types";
import { ActionButton, Message, Panel } from "@/components/account/ui";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { FormField } from "@/components/ui/FormField";
import { postJson } from "@/lib/api";
import type { Field } from "@/lib/registration";

type Admin = {
  id: string;
  fullName: string;
  email: string;
  status: Status;
  isYou: boolean;
};

const fields: Field[] = [
  { name: "fullName", label: "Admin's name", kind: "text" },
  { name: "email", label: "Admin's email", kind: "email" },
];

const NOTE = "An admin can do everything you can, including adding and removing admins. Add only people you trust.";

/** Admins add and remove other admins here. */
export function AdminsPanel() {
  const { data, error: loadError } = useServerData<{ admins: Admin[] }>("/api/admins");
  const refresh = useRefresh();
  const [given, setGiven] = useState({ name: "", password: "" });
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  /** Sends one change and shows the new password, if there is one. Returns whether it worked. */
  async function send(path: string, body: object, name: string) {
    const result = await postJson<{ password?: string }>(path, body);
    setGiven({ name, password: result.data?.password ?? "" });
    setError(result.error ?? "");
    if (!result.data) return false;
    refresh();
    return true;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const answers = Object.fromEntries(new FormData(form));
    setIsSaving(true);
    const isDone = await send("/api/admins", answers, String(answers.fullName));
    setIsSaving(false);
    if (isDone) form.reset();
  }

  function resetPassword({ id, fullName }: Admin, current: string) {
    return send("/api/admins/password", { userId: id, current }, fullName);
  }

  function changeAccess({ id, fullName, status }: Admin, current: string) {
    const newStatus = status === "active" ? "suspended" : "active";
    return send("/api/admins/access", { userId: id, status: newStatus, current }, fullName);
  }

  return (
    <Panel title="Admins" note={NOTE}>
      <form method="post" onSubmit={handleSubmit}>
        <div className="grid items-start gap-4 md:grid-cols-3">
          {fields.map((field) => (
            <FormField key={field.name} field={field} idPrefix="admin-" />
          ))}
          <PasswordInput
            id="admin-current"
            name="current"
            label="Your own password"
            autoComplete="current-password"
            isMarked
            required
          />
        </div>
        <ActionButton type="submit" className="mt-4" disabled={isSaving}>
          Add admin
        </ActionButton>
      </form>
      <Message text={error || loadError} isError />
      {given.password && (
        <p role="status" className="text-sm text-ink">
          Password of {given.name}: <code className="font-semibold select-all">{given.password}</code>. It is shown
          only once. Give it to them yourself and ask them to change it in My account.
        </p>
      )}
      <ul className="mt-2 divide-y divide-line">
        {data?.admins.map((admin) => (
          <li
            key={admin.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm/[22px] text-body"
          >
            <div className="min-w-0">
              <p className="font-semibold text-ink">
                {admin.fullName}
                {admin.isYou && " (you)"}
                {admin.status !== "active" && " (access removed)"}
              </p>
              <p className="wrap-anywhere">{admin.email}</p>
            </div>
            {!admin.isYou && (
              <div className="flex flex-wrap items-end gap-2">
                <PasswordConfirm
                  label="Reset password"
                  confirmLabel="Yes, reset"
                  subject={`of ${admin.fullName}`}
                  onConfirm={(current) => resetPassword(admin, current)}
                />
                <PasswordConfirm
                  key={admin.status}
                  label={admin.status === "active" ? "Remove access" : "Give access back"}
                  confirmLabel={admin.status === "active" ? "Yes, remove" : "Yes, give back"}
                  subject={`${admin.status === "active" ? "of" : "to"} ${admin.fullName}`}
                  onConfirm={(current) => changeAccess(admin, current)}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
