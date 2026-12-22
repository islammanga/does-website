import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { serverClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { AuthFrame } from "@/components/admin/AuthFrame";
import { SubmitButton } from "@/components/admin/SubmitButton";

// Only paths on this site (not "//other.site", which browsers treat as another site).
const safePath = (s: string | undefined) => (s && s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "");
const LAST_EMAIL = "dose_login_email";

async function signIn(form: FormData) {
  "use server";
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const next = String(form.get("next") ?? "");
  const supa = await serverClient();
  const { error } = await supa.auth.signInWithPassword({ email, password });
  if (error) {
    // Keep the email filled in after a wrong password (for 5 minutes, on this device only).
    (await cookies()).set(LAST_EMAIL, email.slice(0, 200), { httpOnly: true, secure: true, sameSite: "lax", maxAge: 300, path: "/login" });
    redirect(`/login?error=wrong${next ? `&next=${encodeURIComponent(next)}` : ""}`);
  }
  (await cookies()).delete({ name: LAST_EMAIL, path: "/login" });
  const p = await getCurrentProfile();
  if (!p?.is_active) { await supa.auth.signOut(); redirect("/login?error=inactive"); }
  redirect(safePath(next) || (p.role === "admin" ? "/admin" : "/dashboard"));
}

const MESSAGES: Record<string, string> = {
  wrong: "Email or password is not correct.",
  inactive: "This account is not active. Ask an administrator.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { error, next } = await searchParams;
  const p = await getCurrentProfile().catch(() => null);
  if (p?.is_active) redirect(safePath(next) || (p.role === "admin" ? "/admin" : "/dashboard"));
  const lastEmail = error === "wrong" ? (await cookies()).get(LAST_EMAIL)?.value ?? "" : "";
  return (
    <AuthFrame title="Welcome back." sub="Sign in with the email the Dose team set up for you.">
      {error && <p className="notice err" role="alert">{MESSAGES[error] ?? "Could not sign in."}</p>}
      <form action={signIn}>
        <input type="hidden" name="next" value={next ?? ""} />
        <label className="f">Work email<input name="email" type="email" required autoComplete="email" defaultValue={lastEmail} placeholder="name@doseinvestment.com" /></label>
        <div className="f-pw">
          <div className="au-row"><label className="lbl" htmlFor="pw">Password</label><a href="/forgot-password">Forgot it?</a></div>
          <input id="pw" name="password" type="password" required autoComplete="current-password" />
        </div>
        <SubmitButton className="btn" label="Sign in" pendingLabel="Signing in…" />
      </form>
      <p className="au-foot">Accounts are made by the Dose team. Need one? Ask an administrator. <a href="/">Back to the website</a></p>
    </AuthFrame>
  );
}
