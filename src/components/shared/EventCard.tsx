import { CalendarDays } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { DaysLeft } from "@/components/shared/DaysLeft";
import { Badge } from "@/components/ui/Badge";
import type { EventItem } from "@/lib/types";
import { formatDate } from "@/lib/utils";

export function EventCard({ event }: { event: EventItem }) {
  return (
    <Link
      href={event.href}
      className="group relative block h-[250px] overflow-hidden rounded-card shadow-box transition-transform duration-300 hover:-translate-y-[5px]"
    >
      <Image
        src={event.image}
        alt=""
        fill
        className="object-cover object-top transition-transform duration-500 group-hover:scale-105"
      />
      <div className="absolute inset-x-0 bottom-0 h-4/5 bg-linear-to-t from-black/95 via-black/50 to-transparent" />
      <div className="absolute top-2.5 right-2.5">
        <Badge>{event.level}</Badge>
      </div>
      <div className="absolute inset-x-2.5 bottom-7 text-white">
        <h3 className="mb-2 truncate font-heading text-[13px]/[20px]">{event.title}</h3>
        <div className="flex items-center justify-between gap-2">
          <p className="flex min-w-0 items-center gap-1.5 text-xs">
            <CalendarDays aria-hidden className="size-3.5 shrink-0" />
            <span className="truncate">
              {formatDate(event.startDate)}, {event.location}
            </span>
          </p>
          <DaysLeft date={event.startDate} />
        </div>
      </div>
    </Link>
  );
}
