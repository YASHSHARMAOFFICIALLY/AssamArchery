import type { Metadata } from "next";
import { PageBanner } from "@/components/layout/PageBanner";
import { GalleryPage } from "@/components/shared/GalleryPage";

export const metadata: Metadata = {
  title: "Gallery",
  description: "Photos of archery events and training in Assam.",
};

export default function Page() {
  return (
    <>
      <PageBanner title="OUR GALLERY" />
      <GalleryPage />
    </>
  );
}
