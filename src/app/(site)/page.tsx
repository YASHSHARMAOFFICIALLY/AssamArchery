import { AboutAssociation } from "@/components/home/AboutAssociation";
import { Awards } from "@/components/home/Awards";
import { DocumentsAndQuickLinks } from "@/components/home/DocumentsAndQuickLinks";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import { LatestNews } from "@/components/home/LatestNews";
import { NationalRankings } from "@/components/home/NationalRankings";
import { PhotoGallery } from "@/components/home/PhotoGallery";
import { Sponsors } from "@/components/home/Sponsors";
import { UpcomingEvents } from "@/components/home/UpcomingEvents";
import { awards } from "@/data/awards";
import { events } from "@/data/events";
import { galleryImages } from "@/data/gallery";
import { heroSlides } from "@/data/hero";
import { news } from "@/data/news";
import { rankings } from "@/data/rankings";
import { site } from "@/data/site";
import { sponsors } from "@/data/sponsors";

export default function HomePage() {
  const hasNews = news.length > 0;

  return (
    <>
      <h1 className="sr-only">{site.name}</h1>
      <HeroCarousel slides={heroSlides} />
      {/* Introduces the association until there is news to lead with. */}
      {hasNews ? <LatestNews /> : <AboutAssociation />}
      {events.length > 0 && <UpcomingEvents />}
      <DocumentsAndQuickLinks />
      {galleryImages.length > 0 && <PhotoGallery />}
      {awards.length > 0 && <Awards />}
      {rankings.length > 0 && <NationalRankings rankings={rankings} />}
      {sponsors.length > 0 && <Sponsors />}
    </>
  );
}
