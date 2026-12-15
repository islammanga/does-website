"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function SideNav({ items }: { items: { href: string; label: string; badge?: number }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Sections">
      {items.map((i) => {
        const active = i.href === "/admin" || i.href === "/dashboard" ? path === i.href : path.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} aria-current={active ? "page" : undefined}>
            {i.label}
            {i.badge ? <span className="nav-badge" aria-label={`${i.badge} new`}>{i.badge > 99 ? "99+" : i.badge}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
