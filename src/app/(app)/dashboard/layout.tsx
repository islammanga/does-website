import { requireMember } from "@/lib/auth";
import { Shell } from "@/components/admin/Shell";
import { serverClient } from "@/lib/supabase/server";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireMember();
  const supa = await serverClient();
  const { count: stars } = await supa.from("favorites").select("market_project_id", { count: "exact", head: true });
  const nav: { href: string; label: string; badge?: number; badgeLabel?: string }[] = [
    { href: "/dashboard", label: "Market map" },
    { href: "/dashboard?fav=1", label: "My shortlist", badge: stars ?? 0, badgeLabel: "saved" },
    { href: "/dashboard/compare", label: "Compare" },
    { href: "/dashboard/account", label: "My account" },
  ];
  if (profile.role === "admin") nav.push({ href: "/admin/market-import", label: "Import market data" }, { href: "/admin", label: "Admin portal ↗" });
  return <Shell profile={profile} nav={nav} label="PARTNER DASHBOARD">{children}</Shell>;
}
