import { Container } from "@/components/ui/Container";

export function PageBanner({ title }: { title: string }) {
  return (
    <div className="border-b-4 border-brand-red bg-navy py-12 text-center text-white md:py-16">
      <Container>
        <h1 className="font-heading text-[30px]/[38px] font-bold md:text-[40px]/[50px]">{title}</h1>
      </Container>
    </div>
  );
}
