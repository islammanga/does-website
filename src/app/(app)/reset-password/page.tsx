import Link from "next/link";
import { cookies } from "next/headers";
import { serverClient } from "@/lib/supabase/server";
import { RESET_COOKIE } from "@/lib/reset";
import { PasswordForm } from "@/components/admin/PasswordForm";

export const metadata = { title: "Choose a new password · Dose Investment", robots: { index: false } };

// Reached from the emailed link (via /auth/confirm, which signs the person in for this step).
export default async function ResetPassword() {
  const supa = await serverClient();
  const [{ data: { user } }, jar] = await Promise.all([supa.auth.getUser(), cookies()]);
  const fromEmail = jar.get(RESET_COOKIE)?.value === "1";
  return (
    <div className="login">
      <div className="card">
        <h1 style={{ fontSize: 20, textAlign: "center" }}>Choose a new password</h1>
        {user && fromEmail ? (
          <>
            <p className="sub" style={{ textAlign: "center", marginBottom: 20, fontSize: 13 }}>For {user.email}</p>
            <PasswordForm mode="reset" />
          </>
        ) : (
          <>
            <p className="notice err" role="alert">This link has expired or was already used.</p>
            <p style={{ textAlign: "center" }}><Link className="btn gold" href="/forgot-password">Send a new link</Link></p>
          </>
        )}
        <p className="sub" style={{ textAlign: "center", marginTop: 16, fontSize: 13 }}><Link href="/login">← Back to sign in</Link></p>
      </div>
    </div>
  );
}
