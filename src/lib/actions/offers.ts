"use server";
// Offers sent: save an offer when a partner sends it, and change its follow-up status.
// Runs as the signed-in partner, so the database rules (17-portal-offers.sql) decide what is allowed.
import { revalidatePath } from "next/cache";
import { serverClient } from "@/lib/supabase/server";
import { requireMember } from "@/lib/auth";
import { offerTotal, STATUSES, type OfferItem } from "@/lib/offers";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const txt = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b-\u001f]/g, "").trim().slice(0, max) : "");
const numOrNull = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 1e11 ? v : null);
const pct = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 200 ? v : null);

function cleanItem(i: any): OfferItem | null {
  if (!i || typeof i !== "object" || !UUID.test(String(i.pid))) return null;
  const o = Array.isArray(i.plans) ? i.plans[0] : null;
  return {
    pid: String(i.pid), p: txt(i.p, 120), w: txt(i.w, 120), dev: txt(i.dev, 120), ready: !!i.ready, dl: txt(i.dl, 40),
    t: txt(i.t, 80), cat: txt(i.cat, 20), ph: txt(i.ph, 60), b: typeof i.b === "number" && i.b >= 0 && i.b < 20 ? i.b : null,
    s: txt(i.s, 40), pr: numOrNull(i.pr), cash: txt(i.cash, 120),
    plans: o ? [{ text: txt(o.text, 300), down: pct(o.down), years: pct(o.years), extra: pct(o.extra) ?? 0, discount: pct(o.discount) ?? 0, increase: pct(o.increase) ?? 0 }] : [],
  };
}

export async function saveOffer(input: {
  client: string; phone: string; lang: string; channel: string; items: unknown[]; plan: string; note: string;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  await requireMember();
  const client = txt(input.client, 120);
  if (!client) return { ok: false, error: "Write the client's name first." };
  const items = (Array.isArray(input.items) ? input.items.slice(0, 40) : []).map(cleanItem).filter((x): x is OfferItem => !!x);
  if (!items.length) return { ok: false, error: "Add at least one unit or project." };
  const names = [...new Set(items.map((i) => i.p))];
  const supa = await serverClient();
  const { data, error } = await supa.from("offers").insert({
    client_name: client,
    client_phone: txt(input.phone, 40).replace(/[^0-9+() -]/g, ""),
    language: input.lang === "ar" ? "ar" : "en",
    channel: input.channel === "pdf" ? "pdf" : "whatsapp",
    market_project_id: items[0].pid,
    project_name: names.join(" · ").slice(0, 300),
    units: items,
    total: offerTotal(items),
    plan: txt(input.plan, 300),
    note: txt(input.note, 1000),
  }).select("id").single();
  if (error || !data) return { ok: false, error: "The offer couldn't be saved. Check your connection and try again." };
  revalidatePath("/dashboard/offers");
  return { ok: true, id: data.id as string };
}

export async function setOfferStatus(id: string, status: string): Promise<{ ok: boolean }> {
  await requireMember();
  if (!UUID.test(id) || !STATUSES.some(([k]) => k === status)) return { ok: false };
  const supa = await serverClient();
  const { error } = await supa.from("offers").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/dashboard/offers");
  return { ok: !error };
}
