// "Not found" inside the portal (an old link, a deleted project or account), in the portal's
// own look instead of the bare default page. Admin links only for admins.
import Link from "next/link";
import { AuthFrame } from "@/components/admin/AuthFrame";
import { getCurrentProfile } from "@/lib/auth";

export default async function PortalNotFound() {
  const me = await getCurrentProfile().catch(() => null);
  const admin = me?.is_active && me.role === "admin";
  return (
    <AuthFrame title="Nothing here." sub="This page doesn't exist, or what it showed has been deleted.">
      <p className="au-foot">
        {me?.is_active ? <Link href="/dashboard">Find a project</Link> : <Link href="/login">Sign in</Link>}
        {admin && <> · <Link href="/admin">Admin overview</Link></>}
        {" · "}<Link href="/en">The website</Link>
      </p>
    </AuthFrame>
  );
}
