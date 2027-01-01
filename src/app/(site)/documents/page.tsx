import type { Metadata } from "next";
import { DocumentsPanel } from "@/components/home/DocumentsPanel";
import { PageBanner } from "@/components/layout/PageBanner";
import { Container } from "@/components/ui/Container";

export const metadata: Metadata = {
  title: "Documents",
  description: "Notices, forms and other documents to download.",
};

export default function Page() {
  return (
    <>
      <PageBanner title="Documents" />
      <Container className="py-[30px]">
        <DocumentsPanel />
      </Container>
    </>
  );
}
