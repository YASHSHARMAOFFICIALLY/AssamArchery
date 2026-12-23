import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/layout/AuthShell";
import { PasswordResetLink } from "@/components/shared/OfficeContact";

export const metadata: Metadata = { title: "Forgot password" };

// Becomes a reset form once the site can send email.
export default function ForgotPasswordPage() {
  return (
    <AuthShell title="Forgot password">
      <p className="text-center text-sm/[24px] text-body">
        To reset your password, email the association office from your registered email address:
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
