import type { Metadata } from "next";
import { LegalPage } from "@/components/shared/LegalPage";
import { privacy } from "@/data/privacy";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What the association collects from its members, who can see it, and how to have it deleted.",
};

export default function Page() {
  return <LegalPage title="Privacy Policy" sections={privacy} />;
}
