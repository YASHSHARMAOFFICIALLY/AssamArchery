"use client";

import { EmptyMessage } from "@/components/shared/EmptyMessage";
import { useContent } from "@/lib/site-content";
import { PageBanner } from "@/components/layout/PageBanner";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

type ComingSoonProps = { title: string; /** The page's own list could not be loaded. */ hasListFailed?: boolean };

export function ComingSoon({ title, hasListFailed }: ComingSoonProps) {
  const { hasFailed } = useContent();
  if (hasFailed || hasListFailed) {
    return (
      <>
        <PageBanner title={title} />
        <EmptyMessage>Could not load this page.</EmptyMessage>
      </>
    );
  }
  return (
    <>
      <PageBanner title={title} />
      <div className="section-pattern py-20 text-center">
        <Container>
          <h2 className="font-heading text-2xl font-bold text-primary">Coming soon</h2>
          <p className="mt-3 mb-8 text-body">
            This page will be published once the association shares its content.
          </p>
          <ButtonLink href="/" variant="outline">
            Back to home
          </ButtonLink>
        </Container>
      </div>
    </>
  );
}
