import type { Metadata } from "next";
import Link from "next/link";
import SiteLayout from "@/app/(site)/layout";
import { PageBanner } from "@/components/layout/PageBanner";
import { Container } from "@/components/ui/Container";

export const metadata: Metadata = { title: "Page not found", alternates: { canonical: null } };

const linkStyle = "inline-flex min-h-11 items-center font-heading font-semibold text-primary underline";

export default function NotFound() {
  return (
    <SiteLayout>
      <PageBanner title="Page not found" />
      <Container className="py-[30px] text-center">
        <p className="text-body">This page does not exist, or it was moved.</p>
        <p className="mt-4 flex flex-wrap justify-center gap-x-8">
          <Link href="/" className={linkStyle}>
            Go to the home page
          </Link>
          <Link href="/contact" className={linkStyle}>
            Contact the office
          </Link>
        </p>
      </Container>
    </SiteLayout>
  );
}
