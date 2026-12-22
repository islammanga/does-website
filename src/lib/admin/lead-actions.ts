"use server";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { isLeadStatus } from "./leads";

/** Leads inbox side panel: status, who it is assigned to, and notes. */
export async function updateLead(id: string, back: string, form: FormData) {
  await requireAdmin();
  const safeBack = back.startsWith("/admin/leads") ? back : "/admin/leads";
  const sep = safeBack.includes("?") ? "&" : "?";
  const status = String(form.get("status") ?? "");
  const assigned = String(form.get("assigned_to") ?? "");
  const notes = String(form.get("notes") ?? "").trim().slice(0, 4000);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !isLeadStatus(status)) redirect(`${safeBack}${sep}error=${encodeURIComponent("That change couldn’t be saved.")}`);
  const supa = await serverClient();
  const { error } = await supa.from("leads").update({
    status, notes, assigned_to: /^[0-9a-f-]{36}$/i.test(assigned) ? assigned : null,
  }).eq("id", id);
  if (error) redirect(`${safeBack}${sep}error=${encodeURIComponent(error.message)}`);
  redirect(`${safeBack}${sep}saved=1`);
}
