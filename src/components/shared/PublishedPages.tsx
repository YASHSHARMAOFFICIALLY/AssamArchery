"use client";

import { ChevronRight, Mail, MapPin } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { DocumentRow } from "@/components/home/DocumentsPanel";
import { PageBanner } from "@/components/layout/PageBanner";
import { BarContent, barPadding } from "@/components/shared/BarRow";
import { EmptyPage } from "@/components/shared/EmptyPage";
import { NoData } from "@/components/shared/NoData";
import { TextPage } from "@/components/shared/TextPage";
import { useFilters } from "@/components/shared/use-filters";
import type { Filter } from "@/components/shared/use-filters";
import { Container } from "@/components/ui/Container";
import { usePages } from "@/components/ui/use-pages";
import { site } from "@/data/site";
import type { ContentItem } from "@/lib/content";
import { useContent } from "@/lib/site-content";
import type { DocumentItem, NavLink } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";

const PAGE_SIZE = 10;
const RECORDS = "Records";

const documentFilters: Filter<DocumentItem>[] = [
  { label: "Year", read: ({ date }) => date?.slice(0, 4), isNewestFirst: true },
  { label: "Level", read: ({ level }) => level },
  { label: "Age group", read: ({ ageGroup }) => ageGroup },
  { label: "Division", read: ({ division }) => division },
];

function PageLinks({ links }: { links: NavLink[] }) {
  return (
    <ul className="space-y-3">
      {links.map(({ label, href }, index) => (
        <li key={href}>
          {/* Few visitors open these, so their code is not loaded early. */}
          <Link href={href} prefetch={false} className={cn("bar-row group", barPadding)}>
            <BarContent icon="bow" title={`${index + 1}. ${label}`}>
              <ChevronRight aria-hidden className="size-5 shrink-0 text-ink" />
            </BarContent>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Records name the group above the title. Other documents show their date at the right end. */
function PageDocument({ document, number }: { document: DocumentItem; number: number }) {
  const { title, category, date, ageGroup, division } = document;
  if (category === RECORDS) {
    const group = [ageGroup, division].filter(Boolean).join(" ");
    return <DocumentRow document={document} icon="target" eyebrow={group} />;
  }
  return <DocumentRow document={document} title={`${number}. ${title}`} tag={date && formatDate(date)} />;
}

type DocumentsPageProps = {
  title: string;
  /** The title in the banner, if it is longer. */
  heading?: string;
  /** Pages that belong to this one. */
  links?: NavLink[];
};

/** The text and the documents whose category has the same name as the page. */
export function DocumentsPage({ title, heading = title, links = [] }: DocumentsPageProps) {
  const { documents, pageTexts } = useContent();
  const text = pageTexts.find(({ page }) => page === title)?.body;
  const ownDocuments = documents.filter(({ category }) => category === title);
  const { visible, controls } = useFilters(ownDocuments, documentFilters);
  const { shown, pager } = usePages(visible, PAGE_SIZE);
  if (ownDocuments.length === 0 && !text && links.length === 0) return <EmptyPage title={heading} />;
  return (
    <>
      <PageBanner title={heading} />
      <Container className="space-y-5 py-[30px]">
        {text && <p className="text-sm/[25px] wrap-anywhere whitespace-pre-line text-body">{text}</p>}
        {links.length > 0 && <PageLinks links={links} />}
        {controls}
        {shown.length > 0 && (
          <ul className="space-y-3">
            {shown.map((document) => (
              <PageDocument
                key={document.file}
                document={document}
                number={links.length + visible.indexOf(document) + 1}
              />
            ))}
          </ul>
        )}
        {ownDocuments.length > 0 && visible.length === 0 && <NoData />}
        {pager}
      </Container>
    </>
  );
}

export function HistoryPage() {
  const { history } = useContent();
  if (!history) return <EmptyPage title="History" />;
  return (
    <TextPage title="History">
      <p className="whitespace-pre-line">{history}</p>
    </TextPage>
  );
}

function OfficeHolder({ name, post, children }: { name: string; post: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-2 text-sm/[18px] wrap-anywhere text-body">
      <div className="mb-2.5">
        <p className="font-medium text-ink">{name}</p>
        <p>{post}</p>
      </div>
      {children}
    </div>
  );
}

function DistrictCard({ item }: { item: ContentItem }) {
  const { district, president, secretary, contact, address } = item;
  return (
    <li className="overflow-hidden rounded-lg border border-line bg-card shadow-form">
      <h2 className="bg-unit-head px-4 py-3 text-center font-heading text-[15px]/[23px] font-semibold text-white">
        {district}
      </h2>
      <div className="grid items-center gap-5 p-2.5 md:grid-cols-[178px_1fr_1fr] md:gap-10 lg:gap-24">
        <Image src={site.logo} alt="" width={150} height={150} className="mx-auto rounded-[10px]" />
        <OfficeHolder name={president ?? "-"} post="President">
          {address && (
            <p className="flex gap-2">
              <MapPin aria-label="Office" className="mt-0.5 size-4 shrink-0 text-ink" />
              {address}
            </p>
          )}
        </OfficeHolder>
        <OfficeHolder name={secretary ?? "-"} post="Secretary">
          {contact && (
            <p className="flex gap-2">
              <Mail aria-label="Contact" className="mt-0.5 size-4 shrink-0 text-ink" />
              {contact}
            </p>
          )}
        </OfficeHolder>
      </div>
    </li>
  );
}

export function DistrictsPage() {
  const { districts } = useContent();
  if (districts.length === 0) return <EmptyPage title="District Associations" />;
  return (
    <>
      <PageBanner title="District Associations" />
      <Container className="py-[30px]">
        <ul className="space-y-2.5">
          {districts.map((item) => (
            <DistrictCard key={item.id} item={item} />
          ))}
        </ul>
      </Container>
    </>
  );
}
