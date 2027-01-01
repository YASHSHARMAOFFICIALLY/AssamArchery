"use client";

import Image from "next/image";
import { useEffect } from "react";
import { PageBanner } from "@/components/layout/PageBanner";
import { EmptyMessage } from "@/components/shared/EmptyMessage";
import { EventDetail } from "@/components/shared/EventDetail";
import { RelatedNews } from "@/components/shared/RelatedNews";
import { Container } from "@/components/ui/Container";
import { site } from "@/data/site";
import { useContent } from "@/lib/site-content";
import { formatDate } from "@/lib/utils";

/** The full text of one news item, event or achievement. */
export function ArticleView() {
  const { articles, events, news } = useContent();
  // Articles only ever arrive in the browser, so the address can be read here.
  const article = articles.find(({ id }) => id === new URLSearchParams(window.location.search).get("id"));
  const title = article?.title;

  useEffect(() => {
    if (!title) return;
    const fullTitle = `${title} | ${site.name}`;
    function showTitle() {
      if (document.title !== fullTitle) document.title = fullTitle;
    }
    showTitle();
    // After a click on a link, Next.js may set the general page title a moment later.
    const observer = new MutationObserver(showTitle);
    observer.observe(document.head, { childList: true, characterData: true, subtree: true });
    return () => observer.disconnect();
  }, [title]);

  if (!article) {
    return (
      <>
        <PageBanner title="Article" />
        <EmptyMessage>This article is no longer available.</EmptyMessage>
      </>
    );
  }
  const href = `/article?id=${article.id}`;
  const event = events.find((item) => item.href === href);
  if (event) return <EventDetail event={event} description={article.body} />;
  const facts = [article.date && formatDate(article.date), article.note].filter(Boolean).join(", ");

  return (
    <div className="bg-cloud">
      <Container className="py-[30px]">
        <article className="overflow-hidden rounded-[20px] bg-card shadow-article">
          {article.image && (
            <Image
              src={article.image}
              alt=""
              width={1200}
              height={800}
              className="h-[240px] w-full object-cover md:h-[480px]"
            />
          )}
          <div className="p-5 wrap-anywhere md:p-10">
            <h1 className="mb-5 font-display text-[25px]/[35px] font-bold text-primary">{article.title}</h1>
            {facts && <p className="mb-5 font-heading text-sm font-semibold text-body">{facts}</p>}
            <p className="font-heading text-base/[28px] whitespace-pre-line text-body md:text-justify">
              {article.body}
            </p>
          </div>
        </article>
        <RelatedNews stories={news.filter((story) => story.href !== href)} />
      </Container>
    </div>
  );
}
