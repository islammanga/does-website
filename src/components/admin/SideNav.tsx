"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

type Item = { href: string; label: string; badge?: number; badgeLabel?: string };

export function SideNav({ items }: { items: Item[] }) {
  const path = usePathname();
  const sp = useSearchParams();
  return (
    <nav aria-label="Sections">
      {items.map((i) => {
        const [p, q] = i.href.split("?");
        const queryMatches = q ? [...new URLSearchParams(q)].every(([k, v]) => sp.get(k) === v) : true;
        let active = (p === "/admin" || p === "/dashboard" ? path === p : path.startsWith(p)) && queryMatches;
        if (p === "/dashboard" && !q && sp.get("fav")) active = false; // "My shortlist" is the same page, filtered
        return (
          <Link key={i.href} href={i.href} aria-current={active ? "page" : undefined}>
            {i.label}
            {i.badge ? <span className="nav-badge" aria-label={`${i.badge} ${i.badgeLabel ?? "new"}`}>{i.badge > 99 ? "99+" : i.badge}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
