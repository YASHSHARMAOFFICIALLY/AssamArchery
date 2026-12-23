"use client";

import { Folder, Play } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { EmptyMessage } from "@/components/shared/EmptyMessage";
import { Container } from "@/components/ui/Container";
import { useContent } from "@/lib/site-content";
import type { GalleryImage, Video } from "@/lib/types";
import { cn } from "@/lib/utils";

const OTHER_PHOTOS = "Other photos";
const grid = "grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-4";
const tile = "group relative block aspect-4/3 w-full overflow-hidden rounded-2xl bg-navy text-left shadow-soft";
const picture = "object-cover transition-transform duration-500 group-hover:scale-105";
const strip = "absolute inset-x-0 bottom-0 flex items-start gap-2 bg-navy/90 px-3 py-2.5 font-heading text-sm/[20px] font-semibold text-white";

/** Photos by album, in the order in which the newest photo of each was published. */
function groupByAlbum(photos: GalleryImage[]) {
  const albums = new Map<string, GalleryImage[]>();
  for (const photo of photos) {
    const name = photo.album ?? OTHER_PHOTOS;
    albums.set(name, [...(albums.get(name) ?? []), photo]);
  }
  return albums;
}

function PhotoGrid({ photos }: { photos: GalleryImage[] }) {
  return (
    <ul className={grid}>
      {photos.map(({ image, alt }) => (
        <li key={image}>
          <a href={image} target="_blank" rel="noreferrer" className={tile}>
            <Image src={image} alt={alt} fill className={picture} />
          </a>
        </li>
      ))}
    </ul>
  );
}

function Photos({ photos }: { photos: GalleryImage[] }) {
  const [openAlbum, setOpenAlbum] = useState("");
  const albums = groupByAlbum(photos);
  const hasAlbums = photos.some(({ album }) => album);
  if (!hasAlbums) return <PhotoGrid photos={photos} />;

  const opened = albums.get(openAlbum);
  if (opened) {
    return (
      <>
        <div className="mb-5 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => setOpenAlbum("")}
            className="min-h-11 rounded-button border border-primary px-5 font-heading text-sm font-semibold text-primary transition-colors hover:bg-primary hover:text-white"
          >
            All albums
          </button>
          <h2 className="font-heading text-xl/[28px] font-bold wrap-anywhere text-primary">{openAlbum}</h2>
        </div>
        <PhotoGrid photos={opened} />
      </>
    );
  }
  return (
    <ul className={grid}>
      {[...albums].map(([name, items]) => (
        <li key={name}>
          <button type="button" onClick={() => setOpenAlbum(name)} className={tile}>
            <Image src={items[0].image} alt="" fill className={picture} />
            <span className={strip}>
              <Folder aria-hidden className="mt-0.5 size-4 shrink-0" />
              <span className="min-w-0 wrap-anywhere">
                {name} ({items.length})
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Videos({ videos }: { videos: Video[] }) {
  return (
    <ul className={grid}>
      {videos.map(({ id, title, href, image }) => (
        <li key={id}>
          <a href={href} target="_blank" rel="noreferrer" className={cn(tile, "on-dark")}>
            {image && <Image src={image} alt="" fill className={picture} />}
            <span className={strip}>
              <Play aria-hidden className="mt-0.5 size-4 shrink-0" />
              <span className="min-w-0 wrap-anywhere">{title}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

const tabs = ["Photos", "Videos"] as const;

export function GalleryPage() {
  const { photos, videos } = useContent();
  const [chosenTab, setTab] = useState<(typeof tabs)[number]>("Photos");
  if (photos.length + videos.length === 0) return <EmptyMessage>No photos published yet.</EmptyMessage>;

  const hasBoth = photos.length > 0 && videos.length > 0;
  const onlyTab = photos.length > 0 ? "Photos" : "Videos";
  const tab = hasBoth ? chosenTab : onlyTab;
  return (
    <div className="section-pattern py-12">
      <Container>
        {hasBoth && (
          <div className="mb-6 flex gap-3">
            {tabs.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={name === tab}
                onClick={() => setTab(name)}
                className={cn(
                  "min-h-11 rounded-button px-6 font-heading text-sm font-semibold transition-colors",
                  name === tab ? "bg-brand-red text-white" : "border border-line bg-card text-primary",
                )}
              >
                {name}
              </button>
            ))}
          </div>
        )}
        {tab === "Photos" ? <Photos photos={photos} /> : <Videos videos={videos} />}
      </Container>
    </div>
  );
}
