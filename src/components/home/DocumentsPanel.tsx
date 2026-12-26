"use client";

import { Download, FileText, Search } from "lucide-react";
import { useState } from "react";
import { documentTabs } from "@/lib/document-categories";
import { useContent } from "@/lib/site-content";
import type { DocumentItem } from "@/lib/types";
import { cn, formatDate } from "@/lib/utils";

export function DocumentRow({ document }: { document: DocumentItem }) {
  const { date, level, ageGroup, division } = document;
  const details = [date && formatDate(date), level, ageGroup, division].filter(Boolean).join(", ");
  return (
    <li>
      <a
        href={document.file}
        target="_blank"
        rel="noreferrer"
        className="group flex min-h-12 items-center gap-4 rounded-card border border-l-4 border-line border-l-primary bg-card px-4 py-3 transition-shadow hover:shadow-soft"
      >
        <FileText aria-hidden className="size-[22px] shrink-0 text-brand-red" />
        <span className="flex-1 font-heading text-sm/[22px] font-medium text-body group-hover:text-brand-red">
          {document.title}
          {details && <span className="block text-xs text-body">{details}</span>}
        </span>
        <Download aria-label="Open file" className="size-5 shrink-0 text-muted" />
      </a>
    </li>
  );
}

export function DocumentsPanel() {
  const { documents } = useContent();
  const [category, setCategory] = useState<string>(documentTabs[0]);
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const visible = documents.filter((document) => {
    return document.category === category && document.title.toLowerCase().includes(query);
  });

  return (
    <section
      aria-label="Important documents"
      className="flex h-[501px] min-w-0 xl:h-0 xl:min-h-full flex-col rounded-[10px] border border-line bg-card shadow-soft"
    >
      <div className="flex gap-2.5 overflow-x-auto border-b border-line p-2.5">
        {documentTabs.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === category}
            onClick={() => setCategory(name)}
            className={cn(
              "shrink-0 rounded-[10px] px-3.5 py-2 font-heading text-sm/[24px] font-semibold transition-colors md:px-6 md:py-[13px] md:text-lg/[24px]",
              name === category ? "bg-brand-red text-white" : "bg-card-gray text-ink hover:text-brand-red",
            )}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="relative mx-4 mt-2.5">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
        />
        <input
          type="search"
          aria-label="Search documents"
          placeholder="Search..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="h-10 w-full rounded-[5px] bg-field pr-3 pl-11 font-heading text-base text-ink placeholder:text-muted md:text-sm"
        />
      </div>
      <ul className="flex-1 space-y-3 overflow-y-auto p-4">
        {visible.map((document) => (
          <DocumentRow key={document.file + document.title} document={document} />
        ))}
        {visible.length === 0 && (
          <li className="py-10 text-center font-heading text-[13px] text-muted">
            {query ? `No documents match "${search.trim()}".` : "No documents in this category yet."}
          </li>
        )}
      </ul>
    </section>
  );
}
