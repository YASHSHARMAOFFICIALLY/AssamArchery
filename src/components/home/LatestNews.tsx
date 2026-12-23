"use client";

import type { ReactNode } from "react";
import { NewsCard } from "@/components/shared/NewsCard";
import { Reveal } from "@/components/shared/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { useContent } from "@/lib/site-content";

type LatestNewsProps = {
  showMore?: boolean;
  /** Shown while there is nothing to list. */
  fallback?: ReactNode;
};

export function LatestNews({ showMore = true, fallback = null }: LatestNewsProps) {
  const { news } = useContent();
  if (news.length === 0) return fallback;
  return (
    <section className="section-pattern py-(--section-y)">
      <Container>
        <Reveal>
          <SectionHeading eyebrow="Latest updates" title="Latest archery news : Assam & beyond" />
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {(showMore ? news.slice(0, 8) : news).map((item) => (
              <li key={item.href + item.title}>
                <NewsCard news={item} />
              </li>
            ))}
          </ul>
          {showMore && (
            <div className="mt-12 text-center">
              <ButtonLink href="/news">VIEW ALL NEWS</ButtonLink>
            </div>
          )}
        </Reveal>
      </Container>
    </section>
  );
}
