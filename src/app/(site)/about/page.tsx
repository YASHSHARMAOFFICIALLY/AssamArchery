import type { Metadata } from "next";
import Link from "next/link";
import { OfficeAddress, OfficeEmail } from "@/components/shared/OfficeContact";
import { TextPage, textHeading } from "@/components/shared/TextPage";
import { site } from "@/data/site";

export const metadata: Metadata = {
  title: "About Us",
  description: "Affiliations, registration number, office address and email of the association.",
};

const details = [
  { label: "Affiliated to", value: site.affiliations.join(", ") },
  { label: "Govt. Regd. No.", value: site.registrationNumber },
  { label: "Office", value: <OfficeAddress /> },
  { label: "Email", value: <OfficeEmail /> },
];

export default function Page() {
  return (
    <TextPage title="About Us">
      <p className="mb-2.5 font-semibold">{site.about}</p>
      {details.map(({ label, value }) => (
        <section key={label} className="mb-2.5">
          <h2 className={textHeading}>{label}</h2>
          <p>{value}</p>
        </section>
      ))}
      <Link href="/office-bearers" className="font-semibold text-primary underline underline-offset-4">
        Office Bearers
      </Link>
    </TextPage>
  );
}
