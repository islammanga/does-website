"use server";
import { after } from "next/server";
import { headers } from "next/headers";
import { publicClient } from "@/lib/supabase/public";
import { emailNewLead } from "@/lib/notify";

export type LeadState = { ok: boolean; error?: boolean };

const s = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);

export async function submitLead(_prev: LeadState, form: FormData): Promise<LeadState> {
  if (s(form, "website", 200)) return { ok: true }; // bot filled the hidden field — pretend success
  const name = s(form, "name", 200);
  const phone = s(form, "phone", 40);
  if (!name || phone.replace(/\D/g, "").length < 6) return { ok: false, error: true };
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
  if (error) return { ok: false, error: true };

  // Email alert after the reply is sent, so the visitor never waits for it (and a failure can't block the lead).
  const h = await headers();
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
