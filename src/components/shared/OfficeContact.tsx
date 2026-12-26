"use client";

import { useContent } from "@/lib/site-content";

/** The office address, as the association last published it. */
export function OfficeAddress() {
  return useContent().contact.address;
}

export function OfficeEmail() {
  return useContent().contact.email;
}

const linkStyle = "inline-block py-2 text-sm font-semibold text-primary underline underline-offset-4 sm:text-base";

/** Everything on the contact page. The phone is shown only when the association published one. */
export function ContactDetails() {
  const { address, email, phone } = useContent().contact;
  const emailLink = (
    <a href={`mailto:${email}`} className={linkStyle}>
      {email}
    </a>
  );
  const phoneLink = (
    <a href={`tel:+91${phone}`} className={linkStyle}>
      {phone}
    </a>
  );
  const details = [
    { label: "Office", value: address },
    { label: "Email", value: emailLink },
    ...(phone ? [{ label: "Phone", value: phoneLink }] : []),
  ];
  return (
    <dl className="mt-8 divide-y divide-line border-y border-line">
      {details.map(({ label, value }) => (
        <div key={label} className="items-center gap-6 py-3 md:flex">
          <dt className="w-40 shrink-0 font-semibold text-ink">{label}</dt>
          <dd className="wrap-anywhere text-body">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PasswordResetLink() {
  const { email } = useContent().contact;
  return (
    <a
      href={`mailto:${email}?subject=Password%20reset`}
      className="mt-3 block text-center text-sm font-semibold wrap-anywhere text-primary underline"
    >
      {email}
    </a>
  );
}
