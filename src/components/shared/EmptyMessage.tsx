import { Container } from "@/components/ui/Container";

export function EmptyMessage({ children }: { children: string }) {
  return (
    <div className="section-pattern py-24">
      <Container>
        <p className="mx-auto w-fit rounded-card border border-line bg-card px-8 py-6 text-center text-body shadow-soft">
          {children}
        </p>
      </Container>
    </div>
  );
}
