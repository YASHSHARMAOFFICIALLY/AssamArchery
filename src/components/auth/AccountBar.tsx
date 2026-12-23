"use client";

import { useEffect, useState } from "react";
import { roleLabels } from "@/lib/roles";
import type { Role } from "@/lib/roles";

/** Shows the signed-in role and a log out button. */
export function AccountBar() {
  const [roles, setRoles] = useState<Role[]>([]);

  useEffect(() => {
    async function loadRoles() {
      const response = await fetch("/api/me");
      if (response.status === 401) window.location.replace("/login");
      if (response.ok) setRoles((await response.json()).roles);
    }
    loadRoles().catch(() => setRoles([]));
  }, []);

  async function logOut() {
    const response = await fetch("/api/logout", { method: "POST" }).catch(() => null);
    if (response?.ok) window.location.replace("/login");
  }

  return (
    <div className="flex items-center justify-end gap-4 text-sm text-body">
      <p>{roles.map((role) => roleLabels[role]).join(", ")}</p>
      <button type="button" onClick={logOut} className="min-h-10 font-semibold text-primary hover:underline">
        Log out
      </button>
    </div>
  );
}
