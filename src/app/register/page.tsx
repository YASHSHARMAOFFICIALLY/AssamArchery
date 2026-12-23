import { ClipboardList, HeartHandshake, Target, Ticket, UserCheck, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/layout/AuthShell";

export const metadata: Metadata = { title: "Register" };

const roles = [
  { name: "Archer", icon: Target },
  { name: "Coach", icon: UserCheck },
  { name: "Team Official", icon: Users },
  { name: "Technical Official", icon: ClipboardList },
  { name: "Archery Fan", icon: Ticket },
  { name: "Escort / Attendant", icon: HeartHandshake },
];

// Phase 1: visual only. Each role becomes a registration form in Phase 2.
export default function RegisterPage() {
  return (
    <AuthShell
      isWide
      title="Register"
      description="Online registration will open soon for these roles."
    >
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {roles.map(({ name, icon: Icon }) => (
          <li
            key={name}
            className="flex flex-col items-center gap-3 rounded-card border border-line px-3 py-6 text-center"
          >
            <Icon aria-hidden className="size-7 text-brand-red" />
            <span className="font-heading text-sm font-semibold text-primary">{name}</span>
          </li>
        ))}
      </ul>
      <p className="mt-5 text-center font-heading text-sm text-body">
        Already registered?
        <Link href="/login" className="ml-1.5 font-semibold text-primary hover:underline">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
