import { requireAdmin } from "@/lib/auth";
import { Shell } from "@/components/admin/Shell";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireAdmin();
  return <Shell profile={profile}>{children}</Shell>;
}
