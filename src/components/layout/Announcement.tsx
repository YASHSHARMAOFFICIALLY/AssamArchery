"use client";

import Image from "next/image";
import type { MouseEvent } from "react";
import { ButtonLink } from "@/components/ui/Button";
import type { ContentItem } from "@/lib/content";
import { useContent } from "@/lib/site-content";

const SEEN_KEY = "seen-announcement";

/** Browsers can refuse storage. The announcement then opens again on the next page load. */
function wasSeen(id: string) {
  try {
    return sessionStorage.getItem(SEEN_KEY) === id;
  } catch {
    return false;
  }
}

function markSeen(id: string) {
  try {
    sessionStorage.setItem(SEEN_KEY, id);
  } catch {}
}

/** Marked as seen when it opens: after closing, a visitor can leave before the browser reports it. */
function openOnce(dialog: HTMLDialogElement | null) {
  if (!dialog || dialog.open || wasSeen(dialog.id)) return;
  dialog.showModal();
  markSeen(dialog.id);
}

const closeDialog = (event: MouseEvent<HTMLElement>) => event.currentTarget.closest("dialog")?.close();

function AnnouncementDialog({ id, title, body, image, link }: ContentItem) {
  return (
    <dialog
      ref={openOnce}
      id={id}
      aria-labelledby="announcement-title"
      className="m-auto max-h-[calc(100dvh-40px)] w-[calc(100%-30px)] max-w-[560px] overflow-y-auto rounded-card bg-card p-5 text-ink shadow-box backdrop:bg-ink/70"
    >
      <h2 id="announcement-title" className="font-heading text-xl/[28px] font-bold wrap-anywhere text-primary">
        {title}
      </h2>
      {image && (
        <Image
          src={image}
          alt=""
          width={1040}
          height={700}
          className="mt-4 h-auto max-h-[50dvh] w-full rounded-lg object-contain"
        />
      )}
      <p className="mt-3 text-base/[26px] wrap-anywhere whitespace-pre-line text-body">{body}</p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {link && (
          <span onClick={closeDialog}>
            <ButtonLink href={link} variant="outline">
              Read more
            </ButtonLink>
          </span>
        )}
        <button
          type="button"
          onClick={closeDialog}
          className="min-h-11 rounded-button bg-primary px-6 font-heading text-sm font-semibold text-white"
        >
          Close
        </button>
      </div>
    </dialog>
  );
}

/** The newest announcement, on top of the page, once per visit. */
export function Announcement() {
  const { announcement } = useContent();
  return announcement ? <AnnouncementDialog {...announcement} /> : null;
}
