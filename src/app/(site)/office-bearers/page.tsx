import type { Metadata } from "next";
import { PageBanner } from "@/components/layout/PageBanner";
import { CommitteeList } from "@/components/shared/CommitteeList";
import { officeBearers } from "@/data/committee";

export const metadata: Metadata = {
  title: "Office Bearers",
  description: "The President, General Secretary, Treasurer and other office bearers.",
};

export default function Page() {
  return (
    <>
      <PageBanner title="Office Bearers" />
      <CommitteeList title="Office Bearers" fallback={officeBearers} />
    </>
  );
}
