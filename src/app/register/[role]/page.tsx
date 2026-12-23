import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { BackHeading } from "@/components/layout/BackHeading";
import { PageBanner } from "@/components/layout/PageBanner";
import { Container } from "@/components/ui/Container";
import { publicRoles, readRoleSlug, roleLabels, roleSlug } from "@/lib/roles";

type RegisterPageProps = { params: Promise<{ role: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return publicRoles.map((role) => ({ role: roleSlug(role) }));
}

export async function generateMetadata({ params }: RegisterPageProps): Promise<Metadata> {
  const role = readRoleSlug((await params).role);
  return { title: `${roleLabels[role]} registration` };
}

/** Like the login page, the long forms have no menu and no footer. */
export default async function RegisterPage({ params }: RegisterPageProps) {
  const role = readRoleSlug((await params).role);
  const name = roleLabels[role];
  return (
    <main className="min-h-dvh pb-10">
      <PageBanner title={role === "fan" ? "Fan Registration" : name} />
      <Container className="pt-[30px]">
        <BackHeading title={`${name} Registration Form`} href="/register" />
        <RegisterForm role={role} />
      </Container>
    </main>
  );
}
