import type { NewsItem } from "@/lib/types";
import { showSamples } from "@/lib/constants";

const sampleNews: NewsItem[] = [
  {
    title: "Sample news: State championship results and team announcement will be published here",
    image: "/images/news/news-1.jpg",
    href: "/news",
  },
  {
    title: "Sample news: Archery equipment distribution for district training centres",
    image: "/images/news/news-2.jpg",
    href: "/news",
  },
  {
    title: "Sample news: Selection trial dates and venue details for the coming season",
    image: "/images/news/news-3.jpg",
    href: "/news",
  },
  {
    title: "Sample news: Coaching camp for junior archers and district coaches",
    image: "/images/news/news-4.jpg",
    href: "/news",
  },
];

// CLIENT CONTENT: add real news here. Images live in public/images/news.
const realNews: NewsItem[] = [];

export const news = showSamples ? sampleNews : realNews;
