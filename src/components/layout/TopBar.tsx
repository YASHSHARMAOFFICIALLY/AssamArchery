import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { site } from "@/data/site";

export function TopBar() {
  return (
    <div className="on-dark pointer-events-auto relative bg-navy py-2.5">
      <Container className="flex flex-col items-center gap-2.5 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        <p className="text-center text-sm/[20px] text-title lg:col-start-2 lg:text-2xl/[30px]">
          {site.localName && <span lang="as">{site.localName} | </span>}
          {site.name}
        </p>
        <div className="flex gap-2.5 lg:justify-self-end">
          <ButtonLink href="/login" variant="white" prefetch={false}>
            Login
          </ButtonLink>
          <ButtonLink href="/register" prefetch={false}>
            Register
          </ButtonLink>
        </div>
      </Container>
    </div>
  );
}
