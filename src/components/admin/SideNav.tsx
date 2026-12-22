"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Ic } from "./PortalIcons";

export type NavItem = { href: string; label: string; icon: string; short?: string; badge?: number; badgeLabel?: string };

/** Which link is the current page. Find covers a project, compare and send; Offers covers send. */
function useActive() {
  const path = usePathname();
  const sp = useSearchParams();
  return (href: string) => {
    const [p, q] = href.split("?");
    if (p === "/dashboard") {
      if (q) return path === "/dashboard" && sp.get("fav") === "1";
      return (path === "/dashboard" && sp.get("fav") !== "1") || /^\/dashboard\/(market|projects|compare)/.test(path);
    }
    if (p === "/dashboard/offers") return path.startsWith("/dashboard/offers") || path.startsWith("/dashboard/send");
    if (p === "/admin") return path === "/admin";
    return path === p || path.startsWith(`${p}/`);
  };
}

const Icon = ({ name }: { name: string }) => { const C = Ic[name as keyof typeof Ic]; return C ? <C /> : null; };
const Badge = ({ i }: { i: NavItem }) =>
  i.badge ? <span className="nav-badge" aria-label={`${i.badge} ${i.badgeLabel ?? "new"}`}>{i.badge > 99 ? "99+" : i.badge}</span> : null;

export function SideNav({ items, label }: { items: NavItem[]; label: string }) {
  const active = useActive();
  return (
    <nav aria-label={label} className="pt-nav">
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={active(i.href) ? "page" : undefined}>
          <Icon name={i.icon} /><span>{i.label}</span><Badge i={i} />
        </Link>
      ))}
    </nav>
  );
}

/** Phone: the bottom tab bar (Find · Saved · Offers · Account). */
export function TabBar({ items }: { items: NavItem[] }) {
  const active = useActive();
  return (
    <nav aria-label="Portal" className="pt-tabs">
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={active(i.href) ? "page" : undefined}>
          <Icon name={i.icon} /><span>{i.short ?? i.label}</span><Badge i={i} />
        </Link>
      ))}
    </nav>
  );
}
