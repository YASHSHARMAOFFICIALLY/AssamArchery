import { AboutAssociation } from "@/components/home/AboutAssociation";
import { Awards } from "@/components/home/Awards";
import { DocumentsAndQuickLinks } from "@/components/home/DocumentsAndQuickLinks";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import { LatestNews } from "@/components/home/LatestNews";
import { NationalRankings } from "@/components/home/NationalRankings";
import { PhotoGallery } from "@/components/home/PhotoGallery";
import { Sponsors } from "@/components/home/Sponsors";
import { UpcomingEvents } from "@/components/home/UpcomingEvents";
import { MotionProvider } from "@/components/shared/MotionProvider";
import { officeBearers } from "@/data/committee";
import { site } from "@/data/site";

// A section without published content is left out.
export default function HomePage() {
  return (
    <MotionProvider>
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
    </MotionProvider>
  );
}
