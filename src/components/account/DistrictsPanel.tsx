"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ActionButton, Message, Panel } from "@/components/account/ui";
import { FormField } from "@/components/ui/FormField";
import { getJson, postJson } from "@/lib/api";
import { districts } from "@/lib/registration";
import type { Field } from "@/lib/registration";

type DistrictAccount = { id: string; fullName: string; email: string; district: string; lastLoginAt: string | null };

const fields: Field[] = [
  { name: "fullName", label: "Officer's name", kind: "text" },
  { name: "email", label: "Officer's email", kind: "email" },
  { name: "district", label: "District", kind: "select", options: districts },
];

/** Admins create the logins of district associations here. */
export function DistrictsPanel() {
  const [accounts, setAccounts] = useState<DistrictAccount[]>([]);
  const [version, setVersion] = useState(0);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    getJson<{ accounts: DistrictAccount[] }>("/api/districts").then((result) => {
      if (result.data) setAccounts(result.data.accounts);
      else setError(result.error);
    });
  }, [version]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = await postJson<{ password: string }>("/api/districts", Object.fromEntries(new FormData(form)));
    setPassword(result.data?.password ?? "");
    setError(result.error ?? "");
    if (!result.data) return;
    form.reset();
    setVersion(version + 1);
  }

  async function resetPassword(userId: string) {
    const result = await postJson<{ password: string }>("/api/member/password", { userId });
    setPassword(result.data?.password ?? "");
    setError(result.error ?? "");
  }

  return (
    <Panel title="District associations" note="A district officer can approve the members of their own district.">
      <form method="post" onSubmit={handleSubmit}>
        <div className="grid items-start gap-4 md:grid-cols-3">
          {fields.map((field) => (
            <FormField key={field.name} field={field} />
          ))}
        </div>
        <ActionButton type="submit" className="mt-4">
          Create login
        </ActionButton>
      </form>
      <Message text={error} isError />
      {password && (
        <p role="status" className="text-sm text-ink">
          Password: <code className="font-semibold select-all">{password}</code>. It is shown only once. Give it
          to the officer yourself and ask them to change it.
        </p>
      )}
      <ul className="mt-2 divide-y divide-line">
        {accounts.map(({ id, fullName, email, district }) => (
          <li key={id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm/[22px] text-body">
            <div className="min-w-0">
              <p className="font-semibold text-ink">{district}</p>
              <p className="wrap-anywhere">
                {fullName}, {email}
              </p>
            </div>
            <ActionButton look="plain" aria-label={`Reset password of ${fullName}`} onClick={() => resetPassword(id)}>
              Reset password
            </ActionButton>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
