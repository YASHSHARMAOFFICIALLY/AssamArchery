import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { AuthShell } from "@/components/layout/AuthShell";

export const metadata: Metadata = { title: "Register" };

export default function RegisterPage() {
  return (
    <AuthShell isWide title="Register">
      <RegisterForm />
      <p className="mt-5 text-center font-heading text-sm text-body">
        Already registered?
        <Link href="/login" className="ml-1.5 font-semibold text-primary hover:underline">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}
