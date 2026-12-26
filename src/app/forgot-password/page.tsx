import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { AuthShell } from "@/components/layout/AuthShell";
import { PasswordResetLink } from "@/components/shared/OfficeContact";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell title="Forgot password">
      <ForgotPasswordForm />
      <p className="mt-6 border-t border-line pt-4 text-center text-sm/[24px] text-body">
        No email after a few minutes? Write to the association office from your registered email address:
      </p>
      <PasswordResetLink />
      <p className="mt-6 text-center font-heading text-sm">
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Back to login
        </Link>
      </p>
    </AuthShell>
  );
}
