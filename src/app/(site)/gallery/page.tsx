import type { Metadata } from "next";
import { PhotoGallery } from "@/components/home/PhotoGallery";
import { PageBanner } from "@/components/layout/PageBanner";
import { EmptyMessage } from "@/components/shared/EmptyMessage";
import { galleryImages } from "@/data/gallery";

export const metadata: Metadata = { title: "Gallery" };

export default function Page() {
  return (
    <>
      <PageBanner title="Gallery" />
      {galleryImages.length > 0 ? (
        <PhotoGallery showMore={false} />
      ) : (
        <EmptyMessage>No photos published yet.</EmptyMessage>
      )}
    </>
  );
}
