"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** True when `href` is the page being shown (or, for section links, one of its pages). */
export function useActive() {
  const path = usePathname();
  return (href: string) => (href.split("/").length > 2 ? path.startsWith(href) : path === href);
}

export function Nav({ items, label }: { items: { href: string; label: string }[]; label: string }) {
  const active = useActive();
  return (
    <nav className="nav" aria-label={label}>
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={active(i.href) ? "page" : undefined}>
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

export function LangSwitch({ locale, label }: { locale: string; label: string }) {
  const path = usePathname();
  const other = locale === "ar" ? "en" : "ar";
  const href = path.replace(/^\/(en|ar)(?=\/|$)/, `/${other}`) || `/${other}`;
  return <Link className="lang" href={href} hrefLang={other} lang={other}>{label}</Link>;
}
