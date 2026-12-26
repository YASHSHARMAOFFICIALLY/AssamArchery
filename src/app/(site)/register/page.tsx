import type { Metadata } from "next";
import { RoleCards } from "@/components/auth/RoleCards";
import { BackHeading } from "@/components/layout/BackHeading";
import { PageBanner } from "@/components/layout/PageBanner";
import { Container } from "@/components/ui/Container";

export const metadata: Metadata = {
  title: "Register",
  description: "Register as an archer, coach, team official, technical official, escort, fan or executive member.",
};

export default function RoleSelectionPage() {
  return (
    <>
      <PageBanner title="Role Selection" />
      <Container className="py-[30px]">
        <BackHeading title="Select role to register" href="/" isCentered />
        <RoleCards />
      </Container>
    </>
  );
}
