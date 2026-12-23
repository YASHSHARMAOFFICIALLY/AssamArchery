import type { Metadata } from "next";
import { PageBanner } from "@/components/layout/PageBanner";
import { CommitteeList } from "@/components/shared/CommitteeList";
import { officeBearers } from "@/data/committee";

export const metadata: Metadata = { title: "Office Bearers" };

export default function Page() {
  return (
    <>
      <PageBanner title="Office Bearers" />
      <CommitteeList fallback={officeBearers} />
    </>
  );
}
