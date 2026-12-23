"use client";

import { useEffect, useState } from "react";
import { postJson } from "@/lib/api";
import { roleLabels } from "@/lib/roles";
import type { Role } from "@/lib/roles";

type Registration = {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  createdAt: string;
};

const formatDate = (date: string) => new Date(date).toLocaleDateString("en-IN", { dateStyle: "medium" });

/** The admin's list of people waiting for approval. */
export function PendingRegistrations() {
  const [registrations, setRegistrations] = useState<Registration[] | null>(null);
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    async function load() {
      const response = await fetch("/api/registrations");
      if (!response.ok) throw new Error("Could not load registrations");
      setRegistrations((await response.json()).registrations);
    }
    load().catch(() => setMessage("Could not load registrations. Please refresh the page."));
  }, []);

  async function decide(registration: Registration, decision: "active" | "rejected") {
    setIsSaving(true);
    const error = await postJson("/api/registrations", { id: registration.id, decision });
    setIsSaving(false);
    if (error) {
      setMessage(error);
      return;
    }
    setMessage(`${registration.fullName} was ${decision === "active" ? "approved" : "rejected"}.`);
    setRegistrations((current) => current?.filter(({ id }) => id !== registration.id) ?? null);
  }

  return (
    <section className="mx-auto mt-6 max-w-[900px]">
      <h2 className="font-heading text-xl font-bold text-ink">Registrations to approve</h2>
      <p className="mt-1 text-sm/[22px] text-body">
        Email addresses are not checked automatically. Contact the person before you approve them.
      </p>
      <p role="status" className="mt-3 min-h-6 text-sm font-medium text-primary">
        {message}
      </p>
      {registrations?.length === 0 && <p className="text-sm text-body">Nobody is waiting for approval.</p>}
      <ul className="divide-y divide-line">
        {registrations?.map((registration) => (
          <li key={registration.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="min-w-0 text-sm/[22px] text-body">
              <p className="font-semibold wrap-anywhere text-ink">{registration.fullName}</p>
              <p className="wrap-anywhere">{registration.email}</p>
              <p>
                {roleLabels[registration.role]}, {formatDate(registration.createdAt)}
              </p>
            </div>
            <div className="flex gap-2 font-heading text-sm font-semibold">
              <button
                type="button"
                disabled={isSaving}
                aria-label={`Approve ${registration.fullName}`}
                onClick={() => decide(registration, "active")}
                className="h-11 rounded-[10px] bg-primary px-5 text-white disabled:opacity-70"
              >
                Approve
              </button>
              <button
                type="button"
                disabled={isSaving}
                aria-label={`Reject ${registration.fullName}`}
                onClick={() => decide(registration, "rejected")}
                className="h-11 rounded-[10px] border border-line px-5 text-brand-red-dark disabled:opacity-70"
              >
                Reject
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
