"use client";

import Image from "next/image";
import Link from "next/link";
import { useAddRoleSuffix } from "@/components/auth/use-adding-role";
import { publicRoles, roleLabels, roleSlug } from "@/lib/roles";

const cardStyle = [
  "group relative flex h-full flex-col items-center overflow-hidden rounded-2xl border border-ink/5 bg-role-card p-[15px]",
  "shadow-role transition-all duration-400 ease-in-out",
  "hover:-translate-y-2 hover:border-brand-red/15 hover:shadow-role-hover",
  // The red bar that slides in along the top.
  "before:absolute before:inset-x-0 before:top-0 before:h-[5px] before:origin-left before:scale-x-0",
  "before:bg-linear-to-r before:from-brand-red before:to-orange",
  "before:transition-transform before:duration-400 before:ease-in-out hover:before:scale-x-100",
].join(" ");

export function RoleCards() {
  const suffix = useAddRoleSuffix();

  return (
    <>
      {suffix && <p className="mt-4 text-center text-sm text-body">You are adding a role to your account.</p>}
      <ul className="flex flex-wrap justify-center gap-5 pt-10">
        {publicRoles.map((role) => (
          <li
            key={role}
            className="w-full sm:w-[calc(50%-10px)] md:w-[calc(33.333%-14px)] lg:w-[calc(25%-15px)]"
          >
            {/* A full page load. See useWarningBeforeLeaving. */}
            <Link
              href={`/register/${roleSlug(role)}${suffix}`}
              prefetch={false}
              target="_top"
              className={cardStyle}
            >
              <Image
                src={`/images/roles/${roleSlug(role)}.svg`}
                alt=""
                width={65}
                height={65}
                className="mb-5 size-[65px] object-contain drop-shadow-sm transition-transform duration-400 group-hover:scale-115 group-hover:rotate-5"
              />
              <span className="text-[15px]/[24px] font-semibold text-primary transition-colors duration-300 group-hover:text-brand-red-dark">
                {roleLabels[role]}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
