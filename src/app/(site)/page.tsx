import { AboutAssociation } from "@/components/home/AboutAssociation";
import { Awards } from "@/components/home/Awards";
import { DocumentsAndQuickLinks } from "@/components/home/DocumentsAndQuickLinks";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import { LatestNews } from "@/components/home/LatestNews";
import { NationalRankings } from "@/components/home/NationalRankings";
import { PhotoGallery } from "@/components/home/PhotoGallery";
import { Sponsors } from "@/components/home/Sponsors";
import { UpcomingEvents } from "@/components/home/UpcomingEvents";
import { officeBearers } from "@/data/committee";
import { site } from "@/data/site";
import { showSamples } from "@/lib/constants";

// The first photo is the largest thing on the page. This asks for it before React has started, which takes seconds on
// a slow phone. The carousel then finds it in the browser's cache. A failure only means that it loads later.
const loadFirstPhoto = `
fetch("/api/content")
  .then((response) => response.json())
  .then(({ slide }) => {
    if (!slide?.[0]?.image) return;
    const photo = new Image();
    photo.fetchPriority = "high";
    photo.src = slide[0].image;
  })
  .catch(() => {});`;

// A section without published content is left out.
export default function HomePage() {
  return (
    <>
      {!showSamples && <script dangerouslySetInnerHTML={{ __html: loadFirstPhoto }} />}
      <h1 className="sr-only">{site.name}</h1>
      <HeroCarousel />
      {/* Introduces the association until there is news to lead with. */}
      <LatestNews fallback={<AboutAssociation fallback={officeBearers.slice(0, 3)} />} />
      <UpcomingEvents />
      <DocumentsAndQuickLinks />
      <PhotoGallery />
      <Awards />
      <NationalRankings />
      <Sponsors />
    </>
  );
}
