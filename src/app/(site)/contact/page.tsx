import type { Metadata } from "next";
import { PageBanner } from "@/components/layout/PageBanner";
import { ContactDetails } from "@/components/shared/OfficeContact";
import { Container } from "@/components/ui/Container";
import { site } from "@/data/site";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Office address and email of the Archery Association of Assam.",
};

export default function Page() {
  return (
    <>
      <PageBanner title="Contact Us" />
      <div className="section-pattern py-12">
        <Container>
          <div className="mx-auto max-w-4xl rounded-card border border-line bg-card p-6 shadow-soft md:p-10">
            <h2 className="font-heading text-2xl/[34px] font-bold text-primary">{site.name}</h2>
            <p className="mt-3 text-base/[28px] text-body">
              Write to the office about membership, fees, refunds or events. If you are a member, give your member ID.
            </p>
            <ContactDetails />
          </div>
        </Container>
      </div>
    </>
  );
}
