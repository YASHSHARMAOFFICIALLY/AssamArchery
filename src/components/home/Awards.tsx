"use client";

import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Reveal } from "@/components/shared/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { useContent } from "@/lib/site-content";
import type { Award } from "@/lib/types";

function AwardCard({ award }: { award: Award }) {
  return (
    <Link
      href={award.href}
      className="group relative block aspect-square overflow-hidden rounded-2xl bg-navy text-white shadow-soft"
    >
      <Image
        src={award.image}
        alt=""
        fill
        className="object-cover transition-transform duration-500 group-hover:scale-105"
      />
      <h3 className="absolute inset-x-0 bottom-0 border-t border-white/10 bg-navy/85 px-4 py-[18px] text-center font-heading text-base/[24px] font-semibold tracking-wider uppercase">
        {award.name}
      </h3>
      <div className="absolute inset-0 flex translate-y-full flex-col bg-black/85 p-5 transition-transform duration-500 group-hover:translate-y-0 group-focus-visible:translate-y-0">
        <p aria-hidden className="border-b border-white/25 pb-2 font-heading text-lg/[27px] font-bold">
          {award.name}
        </p>
        <p className="mt-4 line-clamp-5 text-[13px]/[20px] text-white/85">{award.description}</p>
        <p className="mt-auto flex items-center gap-6 font-heading text-sm font-semibold">
          <span className="grid size-10 place-items-center rounded-full bg-brand-red">
            <ArrowRight aria-hidden className="size-4" />
          </span>
          Explore more
        </p>
      </div>
    </Link>
  );
}

type AwardsProps = {
  showMore?: boolean;
  /** Shown while there is nothing to list. */
  fallback?: ReactNode;
};

export function Awards({ showMore = true, fallback = null }: AwardsProps) {
  const { awards } = useContent();
  if (awards.length === 0) return fallback;
  return (
    <section className="py-(--section-y)">
      <Container>
        <Reveal>
          <SectionHeading eyebrow="Latest gallery" title="Award gallery" />
          <ul className="mt-10 grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
            {(showMore ? awards.slice(0, 8) : awards).map((award) => (
              <li key={award.href + award.name}>
                <AwardCard award={award} />
              </li>
            ))}
          </ul>
          {showMore && awards.length > 8 && (
            <div className="mt-10 text-center">
              <ButtonLink href="/achievements" variant="outline">
                VIEW ALL ACHIEVEMENTS &gt;
              </ButtonLink>
            </div>
          )}
        </Reveal>
      </Container>
    </section>
  );
}
