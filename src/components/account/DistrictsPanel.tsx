"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ConfirmButton } from "@/components/account/ConfirmButton";
import type { Status } from "@/components/account/types";
import { ActionButton, Message, Panel } from "@/components/account/ui";
import { FormField } from "@/components/ui/FormField";
import { getJson, postJson } from "@/lib/api";
import { districts } from "@/lib/registration";
import type { Field } from "@/lib/registration";

type DistrictAccount = {
  id: string;
  roleId: string;
  status: Status;
  fullName: string;
  email: string;
  district: string;
};

const fields: Field[] = [
  { name: "fullName", label: "Officer's name", kind: "text" },
  { name: "email", label: "Officer's email", kind: "email" },
  { name: "district", label: "District", kind: "select", options: districts },
];

/** Admins create the logins of district associations here. */
export function DistrictsPanel() {
  const [accounts, setAccounts] = useState<DistrictAccount[]>([]);
  const [version, setVersion] = useState(0);
  const [given, setGiven] = useState({ name: "", password: "" });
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
    setGiven({ name: String(new FormData(form).get("fullName")), password: result.data?.password ?? "" });
    setError(result.error ?? "");
    if (!result.data) return;
    form.reset();
    setVersion(version + 1);
  }

  async function resetPassword({ id, fullName }: DistrictAccount) {
    const result = await postJson<{ password: string }>("/api/member/password", { userId: id });
    setGiven({ name: fullName, password: result.data?.password ?? "" });
    setError(result.error ?? "");
  }

  async function changeStatus({ roleId, status }: DistrictAccount) {
    const decision = status === "active" ? "suspended" : "active";
    const result = await postJson("/api/members", { id: roleId, decision });
    setError(result.error ?? "");
    setVersion(version + 1);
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
      {given.password && (
        <p role="status" className="text-sm text-ink">
          Password of {given.name}: <code className="font-semibold select-all">{given.password}</code>. It is shown
          only once. Give it to the officer yourself and ask them to change it.
        </p>
      )}
      <ul className="mt-2 divide-y divide-line">
        {accounts.map((account) => (
          <li
            key={account.id}
            className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm/[22px] text-body"
          >
            <div className="min-w-0">
              <p className="font-semibold text-ink">
                {account.district}
                {account.status !== "active" && " (suspended)"}
              </p>
              <p className="wrap-anywhere">
                {account.fullName}, {account.email}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <ConfirmButton
                label="Reset password"
                confirmLabel="Yes, reset"
                subject={`of ${account.fullName}`}
                onConfirm={() => resetPassword(account)}
              />
              <ActionButton
                look="danger"
                aria-label={`${account.status === "active" ? "Suspend" : "Activate"} ${account.fullName}`}
                onClick={() => changeStatus(account)}
              >
                {account.status === "active" ? "Suspend" : "Activate again"}
              </ActionButton>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
