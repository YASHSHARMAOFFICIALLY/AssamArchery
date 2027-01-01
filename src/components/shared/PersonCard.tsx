import { UserRound } from "lucide-react";
import Image from "next/image";
import type { ReactNode } from "react";

type PersonCardProps = { name: string; image?: string; children?: ReactNode };

/** A photo with a name and a few facts, on the target background. */
export function PersonCard({ name, image, children }: PersonCardProps) {
  return (
    <li className="target-card flex flex-col gap-3 p-2.5 transition duration-300 hover:-translate-y-[3px] sm:flex-row sm:items-center sm:gap-5">
      <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-card-gray text-muted">
        {image ? (
          <Image src={image} alt="" width={80} height={80} className="size-full object-cover object-top" />
        ) : (
          <UserRound aria-hidden className="size-9" />
        )}
      </div>
      <div className="min-w-0 space-y-1 font-heading text-[13px]/[20px] wrap-anywhere text-body">
        <p className="text-sm/[20px] font-semibold text-ink">{name}</p>
        {children}
      </div>
    </li>
  );
}

export function PersonFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p>
      <span className="text-sm font-medium text-ink">{label}:</span> {children}
    </p>
  );
}
