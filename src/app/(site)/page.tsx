import { Awards } from "@/components/home/Awards";
import { DocumentsAndQuickLinks } from "@/components/home/DocumentsAndQuickLinks";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import { LatestNews } from "@/components/home/LatestNews";
import { NationalRankings } from "@/components/home/NationalRankings";
import { PhotoGallery } from "@/components/home/PhotoGallery";
import { Sponsors } from "@/components/home/Sponsors";
import { UpcomingEvents } from "@/components/home/UpcomingEvents";
import { site } from "@/data/site";

export default function HomePage() {
  return (
    <>
      <h1 className="sr-only">{site.name}</h1>
      <HeroCarousel />
      <LatestNews />
      <UpcomingEvents />
      <DocumentsAndQuickLinks />
      <PhotoGallery />
      <Awards />
      <NationalRankings />
      <Sponsors />
    </>
  );
}
