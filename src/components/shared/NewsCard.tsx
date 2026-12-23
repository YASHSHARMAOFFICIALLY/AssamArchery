import Image from "next/image";
import Link from "next/link";
import type { NewsItem } from "@/lib/types";

export function NewsCard({ news }: { news: NewsItem }) {
  return (
    <Link
      href={news.href}
      className="group flex h-full flex-col overflow-hidden rounded-card transition duration-300 hover:-translate-y-1.5 hover:shadow-box"
    >
      <div className="relative aspect-video overflow-hidden">
        <Image
          src={news.image}
          alt=""
          fill
          className="object-cover object-top transition-transform duration-500 group-hover:scale-105"
        />
      </div>
      <div className="flex flex-1 flex-col bg-news-body p-2.5 font-heading">
        <h3 className="line-clamp-2 text-sm/[20px] text-ink">{news.title}</h3>
        <p className="mt-auto flex items-center gap-2 pt-2.5 text-xs/[24px] font-semibold tracking-wide text-brand-red-dark uppercase">
          Read more
          <span
            aria-hidden
            className="text-base text-ink transition-transform duration-200 group-hover:translate-x-1"
          >
            →
          </span>
        </p>
      </div>
    </Link>
  );
}
