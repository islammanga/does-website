import { requireAdmin } from "@/lib/auth";
import { NAV } from "@/lib/admin/resources";
import { Shell } from "@/components/admin/Shell";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireAdmin();
  return <Shell profile={profile} nav={[...NAV, { href: "/dashboard", label: "Partner dashboard ↗" }]} label="ADMIN PORTAL">{children}</Shell>;
}
