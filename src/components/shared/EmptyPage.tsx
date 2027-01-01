import { PageBanner } from "@/components/layout/PageBanner";
import { EmptyMessage } from "@/components/shared/EmptyMessage";

type EmptyPageProps = { title: string; /** The page's own list could not be loaded. */ hasListFailed?: boolean };

/** A page whose content the association has not published yet. */
export function EmptyPage({ title, hasListFailed }: EmptyPageProps) {
  return (
    <>
      <PageBanner title={title} />
      <EmptyMessage hasListFailed={hasListFailed} />
    </>
  );
}
