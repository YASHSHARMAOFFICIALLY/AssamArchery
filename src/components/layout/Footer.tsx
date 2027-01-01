"use client";

import { Mail, MapPin, Phone } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/ui/Container";
import { footerLinks, legalLinks, mediaLinks } from "@/data/navigation";
import { site } from "@/data/site";
import { useContent } from "@/lib/site-content";
import type { NavLink } from "@/lib/types";

// Lucide has no brand icons, so these are drawn here.
const socialIcons = {
  facebook: "M14 9h3V5h-3c-2.8 0-4.5 1.8-4.5 4.5V12H7v4h2.500v7h4v-7h3l.700-4h-3.700V9.800c0-.500.300-.800.500-.800Z",
  instagram:
    "M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm0 2a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7Zm5 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm5.300-3.500a1.200 1.200 0 1 1 0 2.400 1.200 1.200 0 0 1 0-2.400Z",
  x: "M3 3h5.500l4.200 5.900L17.800 3H20l-6.300 7.300L21 21h-5.500l-4.600-6.400L5.400 21H3.200l6.700-7.800L3 3Zm3.300 1.800L16.400 19.200h1.500L7.900 4.800H6.300Z",
  youtube:
    "M5 5h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Zm5 3.500v7l6-3.500-6-3.500Z",
};

type SocialName = keyof typeof socialIcons;

function FooterLinks({ title, links }: { title: string; links: NavLink[] }) {
  return (
    <nav aria-label={`Footer: ${title}`}>
      <h2 className="mb-[15px] text-base/[21px] font-semibold text-white">{title}</h2>
      <ul>
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="inline-block py-[5px] transition-colors hover:text-white">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function SocialLinks() {
  const { contact } = useContent();
  const names = Object.keys(socialIcons) as SocialName[];
  const visible = names.filter((name) => contact[name]);
  return (
    <ul className="flex gap-[15px]">
      {visible.map((name) => (
        <li key={name}>
          <a
            href={contact[name]}
            target="_blank"
            rel="noreferrer"
            aria-label={name}
            className="grid size-[42px] place-items-center rounded-full border border-white/90 text-white transition-colors hover:text-title"
          >
            <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" className="size-5">
              <path d={socialIcons[name]} />
            </svg>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function Footer() {
  const { address, email, phone } = useContent().contact;
  const [mailbox, host] = email.split("@");
  return (
    <footer className="on-dark bg-navy pt-[35px] pb-[25px] text-sm/[22px] text-white/80">
      <Container>
        <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-[401fr_254fr_254fr_254fr] xl:gap-4">
          <div className="grid content-start justify-items-start gap-[15px] xl:pr-6">
            <Image src={site.logo} alt="" width={100} height={100} className="rounded-full bg-white" />
            <p>{site.about}</p>
          </div>
          <FooterLinks title="Quick Links" links={footerLinks} />
          <FooterLinks title="Media & Press" links={mediaLinks} />
          <address className="not-italic">
            <h2 className="mb-[15px] text-base/[21px] font-semibold text-white">Contact Info</h2>
            <p className="flex gap-2.5 py-[5px]">
              <MapPin aria-hidden className="mt-0.5 size-4 shrink-0" />
              {address}
            </p>
            <a
              href={`mailto:${email}`}
              className="flex w-fit gap-2.5 py-[5px] wrap-anywhere transition-colors hover:text-white"
            >
              <Mail aria-hidden className="mt-0.5 size-4 shrink-0" />
              {/* A long address breaks before the "@", not inside a word. */}
              <span>
                {mailbox}
                <wbr />
                {host && `@${host}`}
              </span>
            </a>
            {phone && (
              <a href={`tel:+91${phone}`} className="flex w-fit gap-2.5 py-[5px] transition-colors hover:text-white">
                <Phone aria-hidden className="mt-0.5 size-4 shrink-0" />
                {phone}
              </a>
            )}
          </address>
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-white/25 pt-[15px] text-white">
          <p>Copyright © {site.copyrightYear} - All Rights Reserved.</p>
          <ul className="flex flex-wrap gap-x-6">
            {legalLinks.map(({ label, href }) => (
              <li key={href}>
                <Link href={href} className="inline-block py-2.5 underline-offset-4 hover:underline">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          <SocialLinks />
        </div>
      </Container>
    </footer>
  );
}
