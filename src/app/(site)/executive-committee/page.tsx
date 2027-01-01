import type { Metadata } from "next";
import { PageBanner } from "@/components/layout/PageBanner";
import { CommitteeList } from "@/components/shared/CommitteeList";
import { executiveMembers } from "@/data/committee";

export const metadata: Metadata = {
  title: "Executive Committee",
  description: "Members of the executive committee of the association.",
};

export default function Page() {
  return (
    <>
      <PageBanner title="Executive Committee" />
      <CommitteeList title="Executive Committee" fallback={executiveMembers} isExecutive />
    </>
  );
}
