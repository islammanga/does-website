import Link from "next/link";
import { cookies } from "next/headers";
import { serverClient } from "@/lib/supabase/server";
import { RESET_COOKIE } from "@/lib/reset";
import { PasswordForm } from "@/components/admin/PasswordForm";
import { AuthFrame } from "@/components/admin/AuthFrame";

export const metadata = { title: "Choose a new password · Dose Investment", robots: { index: false } };

// Reached from the emailed link (via /auth/confirm, which signs the person in for this step).
export default async function ResetPassword() {
  const supa = await serverClient();
  const [{ data: { user } }, jar] = await Promise.all([supa.auth.getUser(), cookies()]);
  const fromEmail = jar.get(RESET_COOKIE)?.value === "1";
  const ok = !!user && fromEmail;
  return (
    <AuthFrame title="Choose a new password" sub={ok ? `For ${user!.email}` : undefined}>
      {ok ? <PasswordForm mode="reset" /> : (
        <>
          <p className="notice err" role="alert">This link has expired or was already used.</p>
          <Link className="btn" href="/forgot-password">Send a new link</Link>
        </>
      )}
      <p className="au-foot"><Link href="/login">← Back to sign in</Link></p>
    </AuthFrame>
  );
}
