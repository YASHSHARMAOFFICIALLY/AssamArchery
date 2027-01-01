"use client";

import { Menu, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { FocusEvent, KeyboardEvent } from "react";
import { Caret } from "@/components/ui/Caret";
import { Container } from "@/components/ui/Container";
import { mainNav } from "@/data/navigation";
import { site } from "@/data/site";
import type { NavItem } from "@/lib/types";
import { cn } from "@/lib/utils";

const linkStyle = "font-heading text-sm/[20px] font-semibold transition-colors hover:text-brand-red min-[1600px]:text-base/[20px]";

function linkColor(isActive: boolean) {
  return isActive ? "text-brand-red" : "text-primary/76";
}

function isItemActive(item: NavItem, pathname: string) {
  if (item.href === pathname) return true;
  return Boolean(item.children?.some((child) => child.href === pathname));
}

function DesktopDropdown({ item, pathname }: { item: NavItem; pathname: string }) {
  const [isOpen, setIsOpen] = useState(false);

  function closeWhenFocusLeaves(event: FocusEvent<HTMLLIElement>) {
    if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
  }

  function closeOnEscape(event: KeyboardEvent) {
    if (event.key === "Escape") setIsOpen(false);
  }

  return (
    <li
      className="relative"
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
      onBlur={closeWhenFocusLeaves}
      onKeyDown={closeOnEscape}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(true)}
        className={cn("flex items-center gap-[5px] py-[18px]", linkStyle, linkColor(isItemActive(item, pathname)))}
      >
        {item.label}
        <Caret
          className={cn("size-5 transition-transform duration-300", isOpen && "rotate-180")}
        />
      </button>
      <ul
        className={cn(
          "absolute top-full left-0 min-w-[150px] bg-card p-2 shadow-menu transition-all duration-200",
          isOpen ? "visible translate-y-0 opacity-100" : "invisible translate-y-2 opacity-0",
        )}
      >
        {item.children?.map((child) => (
          <li key={child.href}>
            <Link
              href={child.href}
              onClick={() => setIsOpen(false)}
              aria-current={child.href === pathname ? "page" : undefined}
              className={cn(
                "block px-2 py-1.5 text-sm/[21px] font-medium whitespace-nowrap transition-colors hover:text-brand-red",
                child.href === pathname ? "text-brand-red" : "text-body",
              )}
            >
              {child.label}
            </Link>
          </li>
        ))}
      </ul>
    </li>
  );
}

function DesktopNav({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Main" className="hidden justify-center nav:flex">
      <ul className="flex items-center gap-5">
        {mainNav.map((item) => {
          if (!item.href) {
            return <DesktopDropdown key={item.label} item={item} pathname={pathname} />;
          }
          return (
            <li key={item.label}>
              <Link
                href={item.href}
                aria-current={item.href === pathname ? "page" : undefined}
                className={cn("block py-[18px]", linkStyle, linkColor(item.href === pathname))}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function MobileNav({ pathname, onNavigate }: { pathname: string; onNavigate: () => void }) {
  return (
    <nav
      id="mobile-menu"
      aria-label="Main"
      className="absolute inset-x-0 top-full z-10 max-h-[70dvh] overflow-y-auto bg-card py-2 shadow-menu nav:hidden"
    >
      <Container>
        <ul className="divide-y divide-line">
          {mainNav.map((item) => (
            <li key={item.label}>
              {item.href ? (
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  className={cn("block py-3", linkStyle, linkColor(item.href === pathname))}
                >
                  {item.label}
                </Link>
              ) : (
                <details className="group">
                  <summary
                    className={cn(
                      "flex list-none items-center justify-between py-3 [&::-webkit-details-marker]:hidden",
                      linkStyle,
                      linkColor(isItemActive(item, pathname)),
                    )}
                  >
                    {item.label}
                    <Caret
                      className="size-5 transition-transform group-open:rotate-180"
                    />
                  </summary>
                  <ul className="pb-2 pl-4">
                    {item.children?.map((child) => (
                      <li key={child.href}>
                        <Link
                          href={child.href}
                          onClick={onNavigate}
                          className="block py-2.5 text-sm font-medium text-body hover:text-brand-red"
                        >
                          {child.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          ))}
        </ul>
      </Container>
    </nav>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const MenuIcon = isMenuOpen ? X : Menu;

  return (
    <div
      // Above the ticker, whose moving text would otherwise cover the open menu.
      className="pointer-events-auto relative z-10 bg-card"
      onKeyDown={(event) => {
        if (event.key === "Escape") setIsMenuOpen(false);
      }}
    >
      <Link
        href="/"
        aria-label={`${site.name} home`}
        className="absolute top-1.5 left-(--container-inset) z-20 rounded-full border-white bg-card nav:-top-[41px] nav:left-[5%] nav:border-[5px]"
      >
        <Image src={site.logo} alt="" width={80} height={80} className="size-12 nav:size-20" loading="eager" />
      </Link>
      <div
        className={cn(
          "flex h-[60px] items-center justify-end px-(--container-inset) nav:h-[56px] nav:justify-center",
          // On small laptops the middle of the page is too close to the logo.
          "nav:max-[1279px]:pl-[225px]",
        )}
      >
        <DesktopNav pathname={pathname} />
        <button
          type="button"
          aria-expanded={isMenuOpen}
          aria-controls="mobile-menu"
          aria-label={isMenuOpen ? "Close menu" : "Open menu"}
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          className="-mr-2 grid size-11 place-items-center text-ink nav:hidden"
        >
          <MenuIcon aria-hidden className="size-7" />
        </button>
      </div>
      {isMenuOpen && <MobileNav pathname={pathname} onNavigate={() => setIsMenuOpen(false)} />}
    </div>
  );
}
