"use client";

import type { ReactNode } from "react";
import { DocumentRow } from "@/components/home/DocumentsPanel";
import { PageBanner } from "@/components/layout/PageBanner";
import { ComingSoon } from "@/components/shared/ComingSoon";
import { Container } from "@/components/ui/Container";
import { useContent } from "@/lib/site-content";

function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <PageBanner title={title} />
      <Container className="py-12">
        <div className="mx-auto max-w-4xl">{children}</div>
      </Container>
    </>
  );
}

/** Lists the documents whose category has the same name as the page. */
export function DocumentsPage({ title }: { title: string }) {
  const documents = useContent().documents.filter(({ category }) => category === title);
  if (documents.length === 0) return <ComingSoon title={title} />;
  return (
    <Page title={title}>
      <ul className="space-y-3">
        {documents.map((document) => (
          <DocumentRow key={document.file} document={document} />
        ))}
      </ul>
    </Page>
  );
}

export function HistoryPage() {
  const { history } = useContent();
  if (!history) return <ComingSoon title="History" />;
  return (
    <Page title="History">
      <p className="text-base/[28px] wrap-anywhere whitespace-pre-line text-ink">{history}</p>
    </Page>
  );
}

export function DistrictsPage() {
  const { districts } = useContent();
  if (districts.length === 0) return <ComingSoon title="District Associations" />;
  return (
    <Page title="District Associations">
      <ul className="grid gap-4 md:grid-cols-2">
        {districts.map(({ id, district, president, secretary, contact, address }) => (
          <li key={id} className="rounded-card border border-line bg-card p-5 text-sm/[22px] text-body shadow-soft">
            <h2 className="font-heading text-lg/[26px] font-semibold text-primary">{district}</h2>
            {president && <p>President: {president}</p>}
            {secretary && <p>Secretary: {secretary}</p>}
            {contact && <p className="wrap-anywhere">{contact}</p>}
            {address && <p>{address}</p>}
          </li>
        ))}
      </ul>
    </Page>
  );
}
