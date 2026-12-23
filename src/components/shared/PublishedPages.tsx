"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { DocumentRow } from "@/components/home/DocumentsPanel";
import { PageBanner } from "@/components/layout/PageBanner";
import { ComingSoon } from "@/components/shared/ComingSoon";
import { useFilters } from "@/components/shared/use-filters";
import type { Filter } from "@/components/shared/use-filters";
import { Container } from "@/components/ui/Container";
import { useContent } from "@/lib/site-content";
import type { DocumentItem, NavLink } from "@/lib/types";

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

const documentFilters: Filter<DocumentItem>[] = [
  { label: "Year", read: ({ date }) => date?.slice(0, 4), isNewestFirst: true },
  { label: "Level", read: ({ level }) => level },
  { label: "Age group", read: ({ ageGroup }) => ageGroup },
  { label: "Division", read: ({ division }) => division },
];

function PageLinks({ links }: { links: NavLink[] }) {
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {links.map(({ label, href }) => (
        <li key={href}>
          <Link
            href={href}
            // Few visitors open these, so their code is not loaded early.
            prefetch={false}
            className="flex min-h-12 items-center justify-between rounded-card border border-line bg-card px-4 py-3 font-heading text-sm font-semibold text-primary transition-colors hover:text-brand-red"
          >
            {label}
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

type DocumentsPageProps = { title: string; /** Pages that belong to this one. */ links?: NavLink[] };

/** The text and the documents whose category has the same name as the page. */
export function DocumentsPage({ title, links = [] }: DocumentsPageProps) {
  const { documents, pageTexts } = useContent();
  const text = pageTexts.find(({ page }) => page === title)?.body;
  const ownDocuments = documents.filter(({ category }) => category === title);
  const { visible, controls } = useFilters(ownDocuments, documentFilters);
  if (ownDocuments.length === 0 && !text && links.length === 0) return <ComingSoon title={title} />;
  return (
    <Page title={title}>
      <div className="space-y-6">
        {text && <p className="text-base/[28px] wrap-anywhere whitespace-pre-line text-ink">{text}</p>}
        {controls}
        {visible.length > 0 && (
          <ul className="space-y-3">
            {visible.map((document) => (
              <DocumentRow key={document.file} document={document} />
            ))}
          </ul>
        )}
        {ownDocuments.length > 0 && visible.length === 0 && (
          <p className="py-8 text-center text-sm text-body">No documents match.</p>
        )}
        {links.length > 0 && <PageLinks links={links} />}
      </div>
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
