import type { Metadata } from "next";
import { PhotoGallery } from "@/components/home/PhotoGallery";
import { PageBanner } from "@/components/layout/PageBanner";
import { EmptyMessage } from "@/components/shared/EmptyMessage";

export const metadata: Metadata = { title: "Gallery" };

export default function Page() {
  return (
    <>
      <PageBanner title="Gallery" />
      <PhotoGallery showMore={false} fallback={<EmptyMessage>No photos published yet.</EmptyMessage>} />
    </>
  );
}
