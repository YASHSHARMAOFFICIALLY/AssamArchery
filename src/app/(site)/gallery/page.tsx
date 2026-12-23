import type { Metadata } from "next";
import { PhotoGallery } from "@/components/home/PhotoGallery";
import { PageBanner } from "@/components/layout/PageBanner";

export const metadata: Metadata = { title: "Gallery" };

export default function Page() {
  return (
    <>
      <PageBanner title="Gallery" />
      <PhotoGallery showMore={false} />
    </>
  );
}
