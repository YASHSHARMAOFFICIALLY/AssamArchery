import type { MetadataRoute } from "next";
import { footerLinks, mainNav, publishedPages, quickLinks } from "@/data/navigation";
import { site } from "@/data/site";

export const dynamic = "force-static";

/**
 * Every page that the menus link to, and every page of publishedPages. The legal pages are drafts that search engines
 * must not list ("robots" in their page.tsx). Add legalLinks here when that line is removed.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const menu = mainNav.flatMap(({ href, children }) => children?.map((child) => child.href) ?? [href]);
  const links = [...quickLinks, ...footerLinks].map(({ href }) => href);
  const published = Object.keys(publishedPages).map((slug) => `/${slug}`);
  const others = ["/news", "/events", "/documents"];
  const paths = new Set(["/", ...menu, ...links, ...published, ...others]);
  return [...paths].filter((path) => path !== undefined).map((path) => ({ url: new URL(path, site.url).toString() }));
}
