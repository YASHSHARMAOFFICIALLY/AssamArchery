import type { Metadata } from "next";
import { PageBanner } from "@/components/layout/PageBanner";
import { GalleryPage } from "@/components/shared/GalleryPage";

export const metadata: Metadata = { title: "Gallery" };

export default function Page() {
  return (
    <>
      <PageBanner title="Gallery" />
      <GalleryPage />
    </>
  );
}
