import { requireMember } from "@/lib/auth";
import { Shell } from "@/components/admin/Shell";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireMember();
  return <Shell profile={profile}>{children}</Shell>;
}
