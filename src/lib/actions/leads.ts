"use server";
import { publicClient } from "@/lib/supabase/public";

export type LeadState = { ok: boolean; error?: boolean };

const s = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);

export async function submitLead(_prev: LeadState, form: FormData): Promise<LeadState> {
  if (s(form, "website", 200)) return { ok: true }; // bot filled the hidden field — pretend success
  const name = s(form, "name", 200);
  const phone = s(form, "phone", 40);
  if (!name || phone.replace(/\D/g, "").length < 6) return { ok: false, error: true };
  const project_id = s(form, "project_id", 40) || null;
  const { error } = await publicClient().from("leads").insert({
    name, phone, project_id,
    email: s(form, "email", 200),
    message: s(form, "message", 4000),
    unit_type: s(form, "unit_type", 100),
    best_time: s(form, "best_time", 100),
    source_page: s(form, "source_page", 300),
  });
  return error ? { ok: false, error: true } : { ok: true };
}
