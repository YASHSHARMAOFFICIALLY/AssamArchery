import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/layout/AuthShell";
import { site } from "@/data/site";

export const metadata: Metadata = { title: "Forgot password" };

// Becomes a reset form once the site can send email.
export default function ForgotPasswordPage() {
  return (
    <AuthShell title="Forgot password">
      <p className="text-center text-sm/[24px] text-body">
        To reset your password, email the association office from your registered email address:
      </p>
      <a
        href={`mailto:${site.email}?subject=Password%20reset`}
        className="mt-3 block text-center text-sm font-semibold wrap-anywhere text-primary underline"
      >
        {site.email}
      </a>
      <p className="mt-6 text-center font-heading text-sm">
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Back to login
        </Link>
      </p>
    </AuthShell>
  );
}
