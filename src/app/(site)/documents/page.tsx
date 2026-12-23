import type { Metadata } from "next";
import { DocumentsPanel } from "@/components/home/DocumentsPanel";
import { PageBanner } from "@/components/layout/PageBanner";
import { Container } from "@/components/ui/Container";
import { documents } from "@/data/documents";

export const metadata: Metadata = { title: "Documents" };

export default function Page() {
  return (
    <>
      <PageBanner title="Documents" />
      <Container className="py-12">
        <DocumentsPanel documents={documents} />
      </Container>
    </>
  );
}
