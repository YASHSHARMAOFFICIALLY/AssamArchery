import type { HeroSlide } from "@/lib/types";

// CLIENT CONTENT: replace the files in public/images/hero (same names) and edit the headlines.
export const heroSlides: HeroSlide[] = [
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
