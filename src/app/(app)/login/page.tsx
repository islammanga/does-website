import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { serverClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";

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
    <div className="login">
      <div className="card">
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <div style={{ fontFamily: "Josefin Sans", fontWeight: 300, fontSize: 34, letterSpacing: ".14em", color: "#b8913a" }}>DOSE</div>
          <div style={{ fontSize: 10, letterSpacing: ".5em", color: "#6b6455" }}>INVESTMENT</div>
        </div>
        <h1 style={{ fontSize: 20, textAlign: "center" }}>Partner &amp; admin sign in</h1>
        <p className="sub" style={{ textAlign: "center", marginBottom: 20, fontSize: 13 }}>Accounts are created by the Dose team.</p>
        {error && <p className="notice err" role="alert">{MESSAGES[error] ?? "Could not sign in."}</p>}
        <form action={signIn} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <input type="hidden" name="next" value={next ?? ""} />
          <label className="f">Email<input name="email" type="email" required autoComplete="email" defaultValue={lastEmail} /></label>
          <label className="f">Password<input name="password" type="password" required autoComplete="current-password" /></label>
          <button className="btn gold" type="submit">Sign in</button>
        </form>
        <p className="sub" style={{ textAlign: "center", marginTop: 12, fontSize: 13 }}><a href="/forgot-password">Forgot your password?</a></p>
        <p className="sub" style={{ textAlign: "center", marginTop: 16, fontSize: 13 }}><a href="/">← Back to the website</a></p>
      </div>
    </div>
  );
}
