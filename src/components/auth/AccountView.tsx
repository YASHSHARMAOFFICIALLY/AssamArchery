"use client";

import { useEffect, useState } from "react";
import { PendingRegistrations } from "@/components/auth/PendingRegistrations";
import { roleLabels } from "@/lib/roles";
import type { Role } from "@/lib/roles";

/** Shows the signed-in role and a log out button. Admins also see who is waiting for approval. */
export function AccountView() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadRoles() {
      const response = await fetch("/api/me");
      if (response.status === 401) {
        window.location.replace("/login");
        return;
      }
      if (!response.ok) throw new Error("Could not load the account");
      setRoles((await response.json()).roles);
    }
    loadRoles().catch(() => setError("Could not load your account. Please refresh the page."));
  }, []);

  async function logOut() {
    const response = await fetch("/api/logout", { method: "POST" }).catch(() => null);
    if (response?.ok) window.location.replace("/login");
    else setError("You are still logged in. Please try to log out again.");
  }

  return (
    <>
      <div className="flex items-center justify-end gap-4 text-sm text-body">
        <p role="alert" className="text-brand-red-dark">
          {error}
        </p>
        <p>{roles.map((role) => roleLabels[role]).join(", ")}</p>
        <button type="button" onClick={logOut} className="min-h-10 font-semibold text-primary hover:underline">
          Log out
        </button>
      </div>
      {roles.includes("admin") && <PendingRegistrations />}
    </>
  );
}
