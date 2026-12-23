import type { Metadata } from "next";
import { Awards } from "@/components/home/Awards";
import { PageBanner } from "@/components/layout/PageBanner";

export const metadata: Metadata = { title: "Achievements" };

export default function Page() {
  return (
    <>
      <PageBanner title="Achievements" />
      <Awards />
    </>
  );
}
