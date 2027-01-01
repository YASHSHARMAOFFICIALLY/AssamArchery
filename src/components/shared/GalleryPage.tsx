"use client";

import { Folder, Play } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { EmptyMessage } from "@/components/shared/EmptyMessage";
import { NoData } from "@/components/shared/NoData";
import { Container } from "@/components/ui/Container";
import { useContent } from "@/lib/site-content";
import type { GalleryImage, Video } from "@/lib/types";
import { cn } from "@/lib/utils";

const OTHER_PHOTOS = "Other photos";
const grid = "grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4";
const tile = [
  "group flex h-full w-full flex-col overflow-hidden rounded-xl border border-line bg-card text-left shadow-gallery",
  "transition duration-300 hover:-translate-y-1 hover:shadow-box",
].join(" ");
const picture = "object-cover transition-transform duration-500 group-hover:scale-105";

type TileContentProps = { image?: string; alt?: string; caption?: string; Icon?: LucideIcon };

function TileContent({ image, alt = "", caption, Icon }: TileContentProps) {
  return (
    <>
      <span className="relative block h-[201px] w-full overflow-hidden bg-navy">
        {image && <Image src={image} alt={alt} fill className={picture} />}
      </span>
      {caption && Icon && (
        <span className="flex w-full flex-1 items-start gap-2 bg-primary px-3 py-2.5 font-heading text-[13px]/[18px] font-semibold text-white uppercase">
          <Icon aria-hidden className="mt-px size-4 shrink-0 fill-current" />
          <span className="min-w-0 wrap-anywhere">{caption}</span>
        </span>
      )}
    </>
  );
}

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
            <TileContent image={image} alt={alt} />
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
            <TileContent image={items[0].image} caption={`${name} (${items.length})`} Icon={Folder} />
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
          <a href={href} target="_blank" rel="noreferrer" className={tile}>
            <TileContent image={image} caption={title} Icon={Play} />
          </a>
        </li>
      ))}
    </ul>
  );
}

const tabs = ["Photos", "Videos"] as const;
const tabLabels = { Photos: "Photo Gallery", Videos: "Video Gallery" };

export function GalleryPage() {
  const { photos, videos, isLoaded, hasFailed } = useContent();
  const [tab, setTab] = useState<(typeof tabs)[number]>("Photos");
  const isEmpty = tab === "Photos" ? photos.length === 0 : videos.length === 0;
  if (!isLoaded || hasFailed) return <EmptyMessage />;

  return (
    <div className="py-[30px]">
      <div className="section-pattern">
        <Container>
          <div className="mb-[30px] flex flex-wrap gap-5">
            {tabs.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={name === tab}
                onClick={() => setTab(name)}
                className={cn(
                  "min-h-[37px] rounded-lg border px-5 font-heading text-[13px]/[17px] font-semibold uppercase transition-colors",
                  name === tab
                    ? "border-brand-red bg-brand-red text-white shadow-glow"
                    : "border-ink/10 bg-card text-primary",
                )}
              >
                {tabLabels[name]}
              </button>
            ))}
          </div>
          {isEmpty && <NoData />}
          {!isEmpty && tab === "Photos" && <Photos photos={photos} />}
          {!isEmpty && tab === "Videos" && <Videos videos={videos} />}
        </Container>
      </div>
    </div>
  );
}
