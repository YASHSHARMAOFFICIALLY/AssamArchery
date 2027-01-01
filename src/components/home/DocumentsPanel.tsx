"use client";

import { Download, Search } from "lucide-react";
import { useState } from "react";
import { BarContent, barPadding } from "@/components/shared/BarRow";
import type { BarIcon } from "@/components/shared/BarRow";
import { PillTabs } from "@/components/ui/PillTabs";
import { documentTabs } from "@/lib/document-categories";
import { useContent } from "@/lib/site-content";
import type { DocumentItem } from "@/lib/types";
import { cn } from "@/lib/utils";

type DocumentRowProps = { document: DocumentItem; icon?: BarIcon; title?: string; eyebrow?: string; tag?: string };

export function DocumentRow({ document, icon = "bow", title = document.title, eyebrow, tag }: DocumentRowProps) {
  return (
    <li>
      <a href={document.file} target="_blank" rel="noreferrer" className={cn("bar-row group", barPadding)}>
        <BarContent icon={icon} title={title} eyebrow={eyebrow} tag={tag}>
          <Download aria-label="Open file" className="size-4 shrink-0 text-body" />
        </BarContent>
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
      <PillTabs
        names={documentTabs}
        chosen={category}
        onChoose={setCategory}
        className="border-b border-line"
      />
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
