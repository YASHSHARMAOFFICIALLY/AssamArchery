import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/layout/AuthShell";
import { Input } from "@/components/ui/Input";

export const metadata: Metadata = { title: "Login" };

// Phase 1: visual only. Fields stay disabled until real sign-in exists.
export default function LoginPage() {
  return (
    <AuthShell title="Welcome back" description="Online login will open soon.">
      <div className="space-y-4">
        <Input id="email" label="Email or username" autoComplete="username" disabled />
        <Input id="password" label="Password" type="password" autoComplete="current-password" disabled />
        <button
          type="button"
          disabled
          className="h-11 w-full rounded-[10px] bg-brand-red font-heading text-sm font-semibold text-white disabled:cursor-not-allowed"
        >
          Log in
        </button>
      </div>
      <p className="mt-5 text-center font-heading text-sm text-body">
        New here?
        <Link href="/register" className="ml-1.5 font-semibold text-primary hover:underline">
          Register
        </Link>
      </p>
    </AuthShell>
  );
}
