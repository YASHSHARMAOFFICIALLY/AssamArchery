import type { Metadata } from "next";
import { PageBanner } from "@/components/layout/PageBanner";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { OfficeAddress, OfficeEmail } from "@/components/shared/OfficeContact";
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
    <>
      <PageBanner title="About Us" />
      <div className="section-pattern py-12">
        <Container>
          <div className="mx-auto max-w-4xl rounded-card border border-line bg-card p-6 shadow-soft md:p-10">
            <h2 className="font-heading text-2xl/[34px] font-bold text-primary">{site.name}</h2>
            <p className="mt-3 text-base/[28px] text-body">{site.about}</p>
            <dl className="my-8 divide-y divide-line border-y border-line">
              {details.map((detail) => (
                <div key={detail.label} className="gap-6 py-3 md:flex">
                  <dt className="w-40 shrink-0 font-semibold text-ink">{detail.label}</dt>
                  <dd className="wrap-anywhere text-body">{detail.value}</dd>
                </div>
              ))}
            </dl>
            <ButtonLink href="/office-bearers">Office Bearers</ButtonLink>
          </div>
        </Container>
      </div>
    </>
  );
}
