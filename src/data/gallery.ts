import type { GalleryImage } from "@/lib/types";
import { showSamples } from "@/lib/constants";

const sampleGalleryImages: GalleryImage[] = [
  { image: "/images/gallery/gallery-1.jpg", alt: "Gallery placeholder 1" },
  { image: "/images/gallery/gallery-2.jpg", alt: "Gallery placeholder 2" },
  { image: "/images/gallery/gallery-3.jpg", alt: "Gallery placeholder 3" },
  { image: "/images/gallery/gallery-4.jpg", alt: "Gallery placeholder 4" },
  { image: "/images/gallery/gallery-5.jpg", alt: "Gallery placeholder 5" },
  { image: "/images/gallery/gallery-6.jpg", alt: "Gallery placeholder 6" },
  { image: "/images/gallery/gallery-7.jpg", alt: "Gallery placeholder 7" },
  { image: "/images/gallery/gallery-8.jpg", alt: "Gallery placeholder 8" },
];

// CLIENT CONTENT: add real photos here and describe each one in "alt".
const realGalleryImages: GalleryImage[] = [];

export const galleryImages = showSamples ? sampleGalleryImages : realGalleryImages;
