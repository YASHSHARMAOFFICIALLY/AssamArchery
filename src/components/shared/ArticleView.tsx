"use client";

import Image from "next/image";
import { useEffect } from "react";
import { PageBanner } from "@/components/layout/PageBanner";
import { EmptyMessage } from "@/components/shared/EmptyMessage";
import { Container } from "@/components/ui/Container";
import { site } from "@/data/site";
import { useContent } from "@/lib/site-content";
import { formatDate } from "@/lib/utils";

/** The full text of one news item, event or achievement. */
export function ArticleView() {
  const { articles } = useContent();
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
  const facts = [article.date && formatDate(article.date), article.note].filter(Boolean).join(", ");

  return (
    <>
      <PageBanner title={article.title} />
      <Container className="py-12">
        <article className="mx-auto max-w-3xl">
          {facts && <p className="mb-5 text-sm font-semibold text-brand-red-dark">{facts}</p>}
          {article.image && (
            <Image
              src={article.image}
              alt=""
              width={1200}
              height={800}
              className="mb-6 h-auto w-full rounded-card border border-line"
            />
          )}
          <p className="text-base/[28px] wrap-anywhere whitespace-pre-line text-ink">{article.body}</p>
          {article.file && (
            <a
              href={article.file}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-block py-2 font-semibold text-brand-red-dark hover:underline"
            >
              Open the circular
            </a>
          )}
        </article>
      </Container>
    </>
  );
}
