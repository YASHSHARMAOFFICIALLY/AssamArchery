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
import type {
  CommitteeGroup, Division, EventItem, Gender, HeroSlide, Medals, NavLink, Season, Video,
} from "@/lib/types";

export type Article = { id: string; title: string; body: string; image?: string; date?: string; note?: string; file?: string };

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
  announcement: undefined as ContentItem | undefined,
  videos: [] as Video[],
  medals: [] as Medals[],
  awardees: [] as ContentItem[],
  quickLinks: [] as NavLink[],
  team: [] as ContentItem[],
  pageTexts: [] as ContentItem[],
  districts: [] as ContentItem[],
  history: "",
  // The pages that show the committee bring their own list, so other pages do not load it.
  committee: [] as CommitteeGroup[],
  contact: { address: site.address, email: site.email, phone: "", ...socialLinks },
  articles: [] as Article[],
  isLoaded: showSamples,
  hasFailed: false,
};

const emptyContact = { address: "", email: "", phone: "", facebook: "", instagram: "", x: "", youtube: "" };

export type SiteContent = typeof builtIn;

const articleLink = (item: ContentItem) => `/article?id=${item.id}`;
const newestFirst = (a: ContentItem, b: ContentItem) => b.date.localeCompare(a.date);

function toArticle(item: ContentItem): Article {
  const { id, title, image, location, file } = item;
  const date = item.date ?? item.startDate;
  return { id, title, body: item.body ?? "", image, date, note: location, file };
}

const readToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** The next event first. Finished ones come after, the latest first. */
function compareEvents(a: EventItem, b: EventItem) {
  if (a.isOver !== b.isOver) return a.isOver ? 1 : -1;
  const order = a.startDate.localeCompare(b.startDate);
  return a.isOver ? -order : order;
}

const readMovement = ({ rank, previousRank }: ContentItem) => {
  return previousRank ? Number(previousRank) - Number(rank) : undefined;
};

const toMedals = (item: ContentItem): Medals => ({
  id: item.id,
  event: item.event,
  date: item.date,
  location: item.location,
  winners: item.winners,
  gold: Number(item.gold),
  silver: Number(item.silver),
  bronze: Number(item.bronze),
});

/** Turns what the association published into what the pages show. */
function readContent(published: PublicContent): SiteContent {
  const { notice = [], slide = [], event = [], photo = [], achievement = [] } = published;
  const { ranking = [], sponsor = [], district = [], history = [] } = published;
  const { person = [], contact = [], announcement = [], video = [], medal = [] } = published;
  const { awardee = [], quicklink = [], team = [], page = [] } = published;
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
        organiser: item.organiser,
        file: item.file,
        href: articleLink(item),
      }))
      .sort(compareEvents),
    documents: documentItems.map(({ title, category, file, date, level, ageGroup, division }) => {
      return { title, category, file, date, level, ageGroup, division };
    }),
    photos: photo.map(({ image, caption, album }) => ({ image, alt: caption, album })),
    announcement: announcement.find(({ lastDay }) => lastDay >= today),
    videos: video.map(({ id, title, link, image }) => ({ id, title, href: link, image })),
    medals: [...medal].sort(newestFirst).map(toMedals),
    awardees: [...awardee].sort((a, b) => b.year.localeCompare(a.year)),
    quickLinks: quicklink.map(({ title, link }) => ({ label: title, href: link })),
    team: [...team].sort((a, b) => Number(a.position) - Number(b.position)),
    pageTexts: page,
    awards: achievement.map((item) => ({
      name: item.title,
      description: item.body,
      image: item.image,
      href: articleLink(item),
    })),
    rankings: ranking
      .map((item) => ({
        rank: Number(item.rank),
        movement: readMovement(item),
        name: item.name,
        association: item.association,
        points: Number(item.points),
        season: item.season as Season,
        division: item.division as Division,
        gender: item.gender as Gender,
        results: [],
      }))
      .sort((a, b) => a.rank - b.rank),
    sponsors: sponsor.map(({ name, image, link }) => ({ name, logo: image, href: link })),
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
