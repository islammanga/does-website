"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Nav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav className="nav" aria-label="Main">
      {items.map((i) => {
        const active = i.href.split("/").length > 2 ? path.startsWith(i.href) : path === i.href;
        return (
          <Link key={i.href} href={i.href} aria-current={active ? "page" : undefined}>
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function LangSwitch({ locale, label }: { locale: string; label: string }) {
  const path = usePathname();
  const other = locale === "ar" ? "en" : "ar";
  const href = path.replace(/^\/(en|ar)(?=\/|$)/, `/${other}`) || `/${other}`;
  return <Link className="lang" href={href} hrefLang={other} lang={other}>{label}</Link>;
}
