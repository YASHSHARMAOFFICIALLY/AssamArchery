"use client";

import { useContent } from "@/lib/site-content";

/** The office address, as the association last published it. */
export function OfficeAddress() {
  return useContent().contact.address;
}

export function OfficeEmail() {
  return useContent().contact.email;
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
