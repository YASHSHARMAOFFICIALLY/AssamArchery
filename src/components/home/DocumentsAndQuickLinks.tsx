"use client";

import { ArrowRight, Target } from "lucide-react";
import Link from "next/link";
import { DocumentsPanel } from "@/components/home/DocumentsPanel";
import { Reveal } from "@/components/shared/Reveal";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { quickLinks } from "@/data/navigation";
import { useContent } from "@/lib/site-content";

function QuickLinksPanel() {
  const links = [...useContent().quickLinks, ...quickLinks];
  return (
    <nav
      aria-labelledby="quick-links-title"
      className="flex h-[501px] flex-col rounded-[10px] border border-line bg-card p-4"
    >
      <h3
        id="quick-links-title"
        className="mx-auto mb-4 bg-linear-to-r from-links-from to-links-to bg-clip-text font-heading text-[22px]/[30px] font-semibold text-transparent"
      >
        Quick Links
      </h3>
      <ul className="flex-1 space-y-2.5 overflow-y-auto">
        {links.map((link) => (
          <li key={link.label + link.href}>
            <Link
              href={link.href}
              className="group flex items-center gap-2.5 rounded-md border border-ink/25 bg-card p-3 font-heading text-[13px]/[20px] font-medium text-ink transition-colors hover:border-brand-red/30 hover:bg-brand-red/10 hover:text-brand-red-dark"
            >
              <span className="grid size-[30px] place-items-center rounded-lg bg-primary/5">
                <Target aria-hidden className="size-4 text-brand-red" />
              </span>
              <span className="flex-1">{link.label}</span>
              <ArrowRight
                aria-hidden
                className="size-4 transition-transform duration-200 group-hover:translate-x-1"
              />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function DocumentsAndQuickLinks() {
  return (
    <section className="section-pattern py-(--section-y)">
      <Container>
        <Reveal>
          <SectionHeading eyebrow="Assam archery updates" title="Documents & links" />
          <div className="mt-9 grid gap-6 xl:grid-cols-[7fr_3fr]">
            <DocumentsPanel />
            <QuickLinksPanel />
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
