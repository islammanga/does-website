"use server";
import { after } from "next/server";
import { headers } from "next/headers";
import { publicClient } from "@/lib/supabase/public";
import { emailNewLead } from "@/lib/notify";
import { turnstile } from "@/lib/env";

/** `check`: the bot check wasn't passed. `n` counts failed tries, so the form can reset the check. */
export type LeadState = { ok: boolean; error?: boolean; check?: boolean; fail?: boolean; n?: number };

/** Asks Cloudflare whether the visitor passed the Turnstile check. */
async function passedCheck(token: string, ip: string | null): Promise<boolean> {
  const ts = turnstile();
  if (!ts) return true; // not set up: rely on the honeypot and the database limits
  if (!token) return false;
  const body = new URLSearchParams({ secret: ts.secret, response: token });
  if (ip) body.set("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    return Boolean(((await res.json()) as { success?: boolean }).success);
  } catch (e) {
    console.error("[lead] Turnstile check failed:", (e as Error).message);
    return false;
  }
}

const s = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);

export async function submitLead(prev: LeadState, form: FormData): Promise<LeadState> {
  if (s(form, "website", 200)) return { ok: true }; // bot filled the hidden field — pretend success
  const n = (prev.n ?? 0) + 1;
  const name = s(form, "name", 200);
  const phone = s(form, "phone", 40);
  if (!name || phone.replace(/\D/g, "").length < 6) return { ok: false, error: true, n };
  const h = await headers();
  if (!(await passedCheck(s(form, "cf-turnstile-response", 4096), h.get("cf-connecting-ip")))) return { ok: false, check: true, n };
  const project_id = s(form, "project_id", 40) || null;
  const lead = {
    name, phone, project_id,
    email: s(form, "email", 200),
    message: s(form, "message", 4000),
    unit_type: s(form, "unit_type", 100),
    best_time: s(form, "best_time", 100),
    source_page: s(form, "source_page", 300),
  };
  const { error } = await publicClient().from("leads").insert(lead);
  if (error) {
    // includes the database limits (15-lead-limits.sql, code P0429)
    console.error(error.code === "P0429" ? "[lead] limit reached:" : "[lead] could not be saved:", error.message);
    return { ok: false, fail: true, n };
  }

  // Email alert after the reply is sent, so the visitor never waits for it (and a failure can't block the lead).
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host") ?? ""}`;
  after(async () => {
    let projectName = "";
    if (project_id) {
      const { data } = await publicClient().from("projects").select("name_en").eq("id", project_id).maybeSingle();
      projectName = data?.name_en ?? "";
    }
    await emailNewLead(lead, projectName, origin);
  });
  return { ok: true };
}
