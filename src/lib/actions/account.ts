"use server";
// Partner self-service: favourites (stars), change password, forgot/reset password.
// Everything runs as the signed-in user, so the database's security rules apply.
import { cookies, headers } from "next/headers";
import { RESET_COOKIE } from "@/lib/reset";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { serverClient } from "@/lib/supabase/server";
import { getCurrentProfile, requireMember } from "@/lib/auth";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type FormState = { ok?: boolean; error?: string; message?: string };

/** Star (on = true) or un-star a market project for the signed-in partner. */
export async function setFavorite(marketProjectId: string, on: boolean): Promise<{ ok: boolean }> {
  const me = await requireMember();
  if (!UUID.test(marketProjectId)) return { ok: false };
  const supa = await serverClient();
  const { error } = on
    ? await supa.from("favorites").upsert({ user_id: me.id, market_project_id: marketProjectId }, { onConflict: "user_id,market_project_id", ignoreDuplicates: true })
    : await supa.from("favorites").delete().eq("user_id", me.id).eq("market_project_id", marketProjectId);
  return { ok: !error };
}

function checkNew(pw: string, confirm: string): string | null {
  if (pw.length < 8) return "The new password must be at least 8 characters.";
  if (pw.length > 72) return "The new password is too long (72 characters at most).";
  if (pw !== confirm) return "The two new passwords don't match.";
  return null;
}

function authError(e: { message?: string; code?: string } | null): string {
  const m = `${e?.code ?? ""} ${e?.message ?? ""}`.toLowerCase();
  if (m.includes("same_password") || m.includes("different from the old")) return "The new password must be different from the current one.";
  if (m.includes("weak") || m.includes("pwned")) return "That password is too easy to guess. Choose a longer or less common one.";
  if (m.includes("rate") || m.includes("too many")) return "Too many attempts. Wait a few minutes and try again.";
  if (m.includes("reauthentication")) return "For security, sign out, sign in again and then change the password.";
  return "The password couldn't be changed. Try again.";
}

/** My account → name and phone (printed on proposal PDFs). */
export async function updateMyContact(_: FormState, form: FormData): Promise<FormState> {
  await requireMember();
  const name = String(form.get("full_name") ?? "").trim();
  const phone = String(form.get("phone") ?? "").trim();
  if (name.length < 2) return { error: "Enter your name." };
  if (phone && !/^[0-9+() -]{6,40}$/.test(phone)) return { error: "Enter the phone number with digits only (you can use + and spaces)." };
  const supa = await serverClient();
  const { error } = await supa.rpc("set_my_contact", { p_full_name: name, p_phone: phone });
  if (error) return { error: "Your details couldn't be saved. Try again." };
  revalidatePath("/dashboard", "layout");
  return { ok: true, message: "Saved. Your proposals will show these details." };
}

/** My account → change password (needs the current password). */
export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const me = await requireMember();
  const current = String(form.get("current") ?? "");
  const pw = String(form.get("password") ?? "");
  const bad = checkNew(pw, String(form.get("confirm") ?? ""));
  if (bad) return { error: bad };
  if (!current) return { error: "Enter your current password." };
  if (!me.email) return { error: "Your account has no email address. Ask an administrator." };

  const supa = await serverClient();
  const { error: wrong } = await supa.auth.signInWithPassword({ email: me.email, password: current });
  if (wrong) return { error: /rate|too many/i.test(wrong.message) ? authError(wrong) : "Your current password is not correct." };
  const { error } = await supa.auth.updateUser({ password: pw });
  if (error) return { error: authError(error) };
  return { ok: true, message: "Password changed. Use the new one next time you sign in." };
}

async function siteOrigin() {
  const h = await headers();
  const host = h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** /forgot-password: email a reset link. Always gives the same answer, so it can't be used to find accounts. */
export async function requestPasswordReset(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return { error: "Enter the email address you sign in with." };
  const supa = await serverClient();
  const { error } = await supa.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteOrigin()}/auth/confirm?next=/reset-password`,
  });
  if (error && /rate|too many|security purposes/i.test(error.message))
    return { error: "Too many reset emails were asked for. Wait an hour and try again, or ask the Dose team." };
  return { ok: true, message: `If ${email} has an account, a link to choose a new password is on its way. Open it in this browser, within one hour. Check the spam folder too.` };
}

/** /reset-password: set a new password after following the emailed link. */
export async function setNewPassword(_: FormState, form: FormData): Promise<FormState> {
  const pw = String(form.get("password") ?? "");
  const bad = checkNew(pw, String(form.get("confirm") ?? ""));
  if (bad) return { error: bad };
  const supa = await serverClient();
  const jar = await cookies();
  const { data: { user } } = await supa.auth.getUser();
  if (!user || jar.get(RESET_COOKIE)?.value !== "1") return { error: "This reset link has expired. Ask for a new one." };
  const { error } = await supa.auth.updateUser({ password: pw });
  if (error) return { error: authError(error) };
  jar.delete(RESET_COOKIE);
  const p = await getCurrentProfile();
  if (!p?.is_active) { await supa.auth.signOut(); redirect("/login?error=inactive"); }
  redirect(p.role === "admin" ? "/admin?saved=password" : "/dashboard?saved=password");
}

/** My account → sign out everywhere else (other browsers and phones); this device stays signed in. */
export async function signOutOthers(_: FormState): Promise<FormState> {
  await requireMember();
  const supa = await serverClient();
  const { error } = await supa.auth.signOut({ scope: "others" });
  return error ? { error: "That didn't work. Try again." } : { ok: true, message: "Signed out on your other devices." };
}
