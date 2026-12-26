import type { Metadata } from "next";
import { LegalPage } from "@/components/shared/LegalPage";
import { fees } from "@/data/fees";

export const metadata: Metadata = {
  // Remove this line once the association has approved the wording.
  robots: { index: false },
  title: "Membership Fees",
  description: "The yearly membership fee for each role, and how to pay it.",
};

export default function Page() {
  return <LegalPage title="Membership Fees" sections={fees} />;
}
