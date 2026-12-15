import { requireAdmin } from "@/lib/auth";
import { NAV } from "@/lib/admin/resources";
import { Shell } from "@/components/admin/Shell";
import { serverClient } from "@/lib/supabase/server";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireAdmin();
  const supa = await serverClient();
  const { count: newLeads } = await supa.from("leads").select("id", { count: "exact", head: true }).eq("status", "new");
  const nav = NAV.map((n) => (n.href === "/admin/leads" ? { ...n, badge: newLeads ?? 0 } : n));
  return <Shell profile={profile} nav={[...nav, { href: "/dashboard/account", label: "My account" }, { href: "/dashboard", label: "Partner dashboard ↗" }]} label="ADMIN PORTAL">{children}</Shell>;
}
