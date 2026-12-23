import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/auth/LoginForm";
import { AuthShell } from "@/components/layout/AuthShell";
import { site } from "@/data/site";

export const metadata: Metadata = { title: "Login" };

export default function LoginPage() {
  return (
    <AuthShell title={site.name}>
      <LoginForm />
      <p className="mt-5 text-center font-heading text-sm text-body">
        Don&apos;t have an account?
        <Link href="/register" className="ml-1.5 font-semibold text-primary hover:underline">
          Register
        </Link>
      </p>
    </AuthShell>
  );
}
