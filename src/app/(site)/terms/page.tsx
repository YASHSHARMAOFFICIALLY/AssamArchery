import type { Metadata } from "next";
import { LegalPage } from "@/components/shared/LegalPage";
import { terms } from "@/data/terms";

export const metadata: Metadata = {
  // Remove this line once the association has approved the wording.
  robots: { index: false },
  title: "Terms & Conditions",
  description: "The terms for registering with the association and using this website.",
};

export default function Page() {
  return <LegalPage title="Terms & Conditions" sections={terms} />;
}
