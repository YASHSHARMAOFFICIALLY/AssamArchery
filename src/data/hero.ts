import type { HeroSlide } from "@/lib/types";
import { showSamples } from "@/lib/constants";

const sampleHeroSlides: HeroSlide[] = [
  {
    image: "/images/hero/hero-1.jpg",
    alt: "Placeholder for a photo of Assam archers",
    headline: "Every arrow carries the pride of Assam.",
  },
  {
    image: "/images/hero/hero-2.jpg",
    alt: "Placeholder for a championship photo",
    headline: "State championship photos and headline will appear here.",
    href: "/news",
  },
  {
    image: "/images/hero/hero-3.jpg",
    alt: "Placeholder for a training photo",
    headline: "Training young archers in every district of Assam.",
    href: "/about",
  },
];

// CLIENT CONTENT: add slides with photos from public/images/hero.
// A slide without an image shows the logo on a navy background.
const realHeroSlides: HeroSlide[] = [
  { headline: "Every arrow carries the pride of Assam." },
];

export const heroSlides = showSamples ? sampleHeroSlides : realHeroSlides;
