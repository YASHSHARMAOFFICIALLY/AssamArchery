"use client";

import Image from "next/image";
import Link from "next/link";
import { EmptyPage } from "@/components/shared/EmptyPage";
import { RelatedNews } from "@/components/shared/RelatedNews";
import { Container } from "@/components/ui/Container";
import { useContent } from "@/lib/site-content";
import type { NewsItem } from "@/lib/types";
import { cn } from "@/lib/utils";

const LATEST_COUNT = 5;
const heading =
  "mb-[25px] border-b-2 border-brand-red pb-2.5 font-display text-2xl/[36px] font-bold text-primary uppercase";

function Highlight({ story }: { story: NewsItem }) {
  return (
    <section className="lg:pt-[30px]">
      <h2 className={heading}>Our Highlights</h2>
      <Link
        href={story.href}
        className="group relative flex h-[340px] items-end overflow-hidden rounded-[20px] shadow-article md:h-[500px]"
      >
        <Image
          src={story.image}
          alt=""
          fill
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <span aria-hidden className="absolute inset-0 bg-linear-to-t from-black via-black/60 via-40% to-transparent" />
        <span className="relative p-5 text-white md:p-[30px]">
          <span className="block font-display text-xl/[28px] font-bold md:text-[25px]/[35px]">{story.title}</span>
          <span className="mt-5 inline-block rounded bg-brand-red px-5 py-2 font-display text-base/[22px] font-bold uppercase">
            Read more
          </span>
        </span>
      </Link>
    </section>
  );
}

function LatestStories({ stories }: { stories: NewsItem[] }) {
  return (
    <section className="rounded-[20px] bg-card p-5 shadow-article md:p-[30px]">
      <h2 className={heading}>Latest News</h2>
      <ul className="space-y-5">
        {stories.map(({ title, image, href }) => (
          <li key={href + title}>
            <Link href={href} className="group flex items-start gap-[15px]">
              <Image src={image} alt="" width={90} height={70} className="h-[70px] w-[90px] shrink-0 rounded-lg object-cover" />
              <span className="line-clamp-3 text-sm/[20px] font-medium text-ink group-hover:text-brand-red-dark">
                {title}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The newest story in large, the next ones beside it, and all the others below. */
export function NewsPage() {
  const [newest, ...others] = useContent().news;
  if (!newest) return <EmptyPage title="News" />;
  const hasOthers = others.length > 0;
  return (
    <div className="bg-cloud">
      <h1 className="sr-only">News</h1>
      <Container className="py-[25px]">
        <div className={cn("grid items-stretch gap-[30px]", hasOthers && "lg:grid-cols-[7fr_3fr]")}>
          <Highlight story={newest} />
          {hasOthers && <LatestStories stories={others.slice(0, LATEST_COUNT)} />}
        </div>
        <RelatedNews stories={others} />
      </Container>
    </div>
  );
}
