"use client";

import { useEffect, useState } from "react";
import { awards } from "@/data/awards";
import { documents } from "@/data/documents";
import { events } from "@/data/events";
import { galleryImages } from "@/data/gallery";
import { heroSlides } from "@/data/hero";
import { news } from "@/data/news";
import { rankings } from "@/data/rankings";
import { site, socialLinks } from "@/data/site";
import { sponsors } from "@/data/sponsors";
import { tickerItems } from "@/data/ticker";
import { getJson } from "@/lib/api";
import { showSamples } from "@/lib/constants";
import type { ContentItem, PublicContent } from "@/lib/content";
import { groupPeople } from "@/lib/committee";
import type { CommitteeGroup, Division, EventItem, Gender, HeroSlide, Season } from "@/lib/types";

export type Article = { id: string; title: string; body: string; image?: string; date?: string; note?: string };

/** Shown until published content arrives, and wherever nothing is published yet. */
const builtIn = {
  ticker: tickerItems,
  slides: heroSlides,
  news,
  events,
  documents,
  photos: galleryImages,
  awards,
  rankings,
  sponsors,
  districts: [] as ContentItem[],
  history: "",
  // The pages that show the committee bring their own list, so other pages do not load it.
  committee: [] as CommitteeGroup[],
  contact: { address: site.address, email: site.email, phone: "", ...socialLinks },
  articles: [] as Article[],
  isLoaded: showSamples,
  hasFailed: false,
};

const emptyContact = { address: "", email: "", phone: "", facebook: "", instagram: "", youtube: "" };

export type SiteContent = typeof builtIn;

const articleLink = (item: ContentItem) => `/article?id=${item.id}`;
const newestFirst = (a: ContentItem, b: ContentItem) => b.date.localeCompare(a.date);

function toArticle(item: ContentItem): Article {
  const { id, title, image, location } = item;
  const date = item.date ?? item.startDate;
  return { id, title, body: item.body ?? "", image, date, note: location };
}

const readToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** The next event first. Finished ones come after, the latest first. */
function compareEvents(a: EventItem, b: EventItem) {
  if (a.isOver !== b.isOver) return a.isOver ? 1 : -1;
  const order = a.startDate.localeCompare(b.startDate);
  return a.isOver ? -order : order;
}

/** Turns what the association published into what the pages show. */
function readContent(published: PublicContent): SiteContent {
  const { notice = [], slide = [], event = [], photo = [], achievement = [] } = published;
  const { ranking = [], sponsor = [], district = [], history = [] } = published;
  const { person = [], contact = [] } = published;
  const newsItems = [...(published.news ?? [])].sort(newestFirst);
  const documentItems = [...(published.document ?? [])].sort(newestFirst);
  const today = readToday();
  const orBuiltIn = <Item,>(items: Item[], fallback: Item[]) => (items.length > 0 ? items : fallback);

  return {
    ticker: orBuiltIn(
      notice.map(({ text, isNew }) => ({ text, isNew: isNew === "Yes" })),
      builtIn.ticker,
    ),
    slides: orBuiltIn<HeroSlide>(
      slide.map(({ headline, image, link }) => ({ headline, image, href: link })),
      builtIn.slides,
    ),
    news: newsItems.map((item) => ({ title: item.title, image: item.image, href: articleLink(item) })),
    events: event
      .map((item) => ({
        title: item.title,
        level: item.level,
        location: item.location,
        startDate: item.startDate,
        endDate: item.endDate,
        isOver: (item.endDate ?? item.startDate) < today,
        image: item.image,
        href: articleLink(item),
      }))
      .sort(compareEvents),
    documents: documentItems.map(({ title, category, file, date }) => ({ title, category, file, date })),
    photos: photo.map(({ image, caption }) => ({ image, alt: caption })),
    awards: achievement.map((item) => ({
      name: item.title,
      description: item.body,
      image: item.image,
      href: articleLink(item),
    })),
    rankings: ranking
      .map((item) => ({
        rank: Number(item.rank),
        movement: 0,
        name: item.name,
        association: item.association,
        points: Number(item.points),
        season: item.season as Season,
        division: item.division as Division,
        gender: item.gender as Gender,
        results: [],
      }))
      .sort((a, b) => a.rank - b.rank),
    sponsors: sponsor.map(({ name, image }) => ({ name, logo: image })),
    districts: [...district].sort((a, b) => a.district.localeCompare(b.district)),
    history: history[0]?.body ?? "",
    committee: groupPeople(person),
    // Links that were left out become empty texts, which are not shown.
    contact: contact[0] ? { ...emptyContact, ...contact[0] } : builtIn.contact,
    articles: [...newsItems, ...event, ...achievement].map(toArticle),
    isLoaded: true,
    hasFailed: false,
  };
}

// Shared, so a page with many sections asks only once.
let request: Promise<SiteContent> | undefined;

function loadContent() {
  if (showSamples) return Promise.resolve(builtIn);
  request ??= getJson<PublicContent>("/api/content").then(({ data }) => {
    if (data) return readContent(data);
    // The next page visited tries again.
    request = undefined;
    return { ...builtIn, isLoaded: true, hasFailed: true };
  });
  return request;
}

/** Everything published, or the built-in content while it loads. */
export function useContent() {
  const [content, setContent] = useState<SiteContent>(builtIn);
  useEffect(() => {
    loadContent().then(setContent);
  }, []);
  return content;
}
