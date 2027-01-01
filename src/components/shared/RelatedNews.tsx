"use client";

import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePages } from "@/components/ui/use-pages";
import type { NewsItem } from "@/lib/types";

const CARDS_PER_PAGE = 3;

function StoryCard({ story }: { story: NewsItem }) {
  return (
    <li>
      <Link
        href={story.href}
        className="group flex h-full flex-col overflow-hidden rounded border border-ink/20 bg-card"
      >
        <span className="relative block aspect-video overflow-hidden">
          <Image
            src={story.image}
            alt=""
            fill
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </span>
        <span className="flex flex-1 flex-col p-6 text-sm/[22px]">
          <span className="line-clamp-4 font-medium text-ink">{story.title}</span>
          <span className="mt-auto flex items-center gap-3 pt-6 font-semibold text-ink uppercase">
            <span className="grid size-8 place-items-center rounded-full bg-brand-red text-white">
              <ArrowRight aria-hidden className="size-4" />
            </span>
            Read more
          </span>
        </span>
      </Link>
    </li>
  );
}

/** More stories below the news page or below an article, three at a time. */
export function RelatedNews({ stories }: { stories: NewsItem[] }) {
  const { shown, pager } = usePages(stories, CARDS_PER_PAGE);
  if (stories.length === 0) return null;
  return (
    <section className="mt-[30px]">
      <h2 className="mb-[30px] font-display text-[28px]/[42px] font-bold text-brand-red uppercase">Related News</h2>
      <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {shown.map((story) => (
          <StoryCard key={story.href + story.title} story={story} />
        ))}
      </ul>
      {pager}
    </section>
  );
}
