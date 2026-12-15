import { requireMember } from "@/lib/auth";
import { Shell } from "@/components/admin/Shell";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireMember();
  const nav = [{ href: "/dashboard", label: "Market map" }];
  if (profile.role === "admin") nav.push({ href: "/admin/market-import", label: "Import market data" }, { href: "/admin", label: "Admin portal ↗" });
  return <Shell profile={profile} nav={nav} label="PARTNER DASHBOARD">{children}</Shell>;
}
