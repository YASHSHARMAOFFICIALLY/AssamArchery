import { IdCard, User } from "lucide-react";
import { fileUrl, statusLabels } from "@/components/account/types";
import type { Me, Member } from "@/components/account/types";
import { roleLabels } from "@/lib/roles";

const hasCard = ({ status, memberId }: Member) => status === "active" && Boolean(memberId);

/** The member's photo, name and number, over the same photo as the page titles of the website. */
export function MemberBanner({ me, members }: { me: Me; members: Member[] }) {
  const withPhoto = members.find(({ files }) => files.includes("photo"));
  const cards = members.filter(hasCard);

  return (
    <section
      aria-label="Membership"
      className="banner-photo on-dark mb-5 flex flex-wrap items-center gap-5 rounded-card p-5 text-white md:p-7 print:hidden"
    >
      <div className="size-24 shrink-0 overflow-hidden rounded-[10px] border-2 border-white/80 bg-white/10 md:size-28">
        {withPhoto ? (
          // eslint-disable-next-line @next/next/no-img-element -- a private file, not a site image
          <img src={fileUrl(withPhoto.id, "photo")} alt="" className="size-full object-cover" />
        ) : (
          <User aria-hidden strokeWidth={1.25} className="size-full p-5 text-white/70" />
        )}
      </div>
      <div className="min-w-0 flex-1 basis-56">
        <h2 className="font-heading text-2xl/[32px] font-bold wrap-anywhere">{me.fullName}</h2>
        <ul className="mt-2 grid gap-1 text-sm/[22px]">
          {me.memberships.map(({ id, role, status, district, memberId }) => (
            <li key={id}>
              <span className="font-semibold">{roleLabels[role]}</span>
              {district && `, ${district}`}
              <span className="block text-white/85">
                {status === "active" && memberId ? `Member ID: ${memberId}` : statusLabels[status]}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {cards.length > 0 && (
        <div className="grid gap-2">
          {cards.map(({ id, role }) => (
            <a
              key={id}
              href={`/account/card?id=${id}`}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-white px-5 font-heading text-sm font-semibold text-primary transition-colors hover:bg-card-gray"
            >
              <IdCard aria-hidden className="size-5" />
              {cards.length > 1 ? `Open ${roleLabels[role]} ID card` : "Open ID card"}
            </a>
          ))}
        </div>
      )}
    </section>
  );
}
