// The link in Supabase's emails lands here. It turns the one-time code into a
// session, then sends the person on (for a password reset: /reset-password).
import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { serverClient } from "@/lib/supabase/server";
import { RESET_COOKIE } from "@/lib/reset";

const TYPES: EmailOtpType[] = ["recovery", "invite", "magiclink", "signup", "email_change", "email"];

export async function GET(req: Request) {
  const url = new URL(req.url);
  const nextParam = url.searchParams.get("next") ?? "/reset-password";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") && !nextParam.startsWith("/\\") ? nextParam : "/reset-password";
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const supa = await serverClient();

  let ok = false;
  if (code) ok = !(await supa.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash && type && TYPES.includes(type)) ok = !(await supa.auth.verifyOtp({ type, token_hash: tokenHash })).error;

  const res = NextResponse.redirect(new URL(ok ? next : "/forgot-password?error=expired", url.origin));
  // Lets /reset-password skip "current password" for 15 minutes, only after a real email link.
  if (ok && next === "/reset-password")
    res.cookies.set(RESET_COOKIE, "1", { httpOnly: true, secure: url.protocol === "https:", sameSite: "lax", path: "/", maxAge: 15 * 60 });
  return res;
}
