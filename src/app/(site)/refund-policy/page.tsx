import type { Metadata } from "next";
import { LegalPage } from "@/components/shared/LegalPage";
import { refunds } from "@/data/fees";

export const metadata: Metadata = {
  // Remove this line once the association has approved the wording.
  robots: { index: false },
  title: "Refund Policy",
  description: "When the association returns a membership fee, and how to ask for it.",
};

export default function Page() {
  return <LegalPage title="Refund Policy" sections={refunds} />;
}
