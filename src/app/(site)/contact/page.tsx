import type { Metadata } from "next";
import { ContactDetails } from "@/components/shared/OfficeContact";
import { TextPage } from "@/components/shared/TextPage";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Office address and email of the Archery Association of Assam.",
};

export default function Page() {
  return (
    <TextPage title="Contact Us">
      <p>Write to the office about membership, fees, refunds or events. If you are a member, give your member ID.</p>
      <ContactDetails />
    </TextPage>
  );
}
