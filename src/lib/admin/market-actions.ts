"use server";
import { requireAdmin } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { allRows } from "@/lib/supabase/all-rows";
import type { UnitLite } from "@/lib/market/changes";
import { refreshSite } from "@/lib/cache";

/** Import preview: the units on the site now for these market projects (by key), to compare with a new sheet. */
export async function currentUnits(keys: string[]): Promise<{ ok: boolean; units?: Record<string, UnitLite[]>; error?: string }> {
  await requireAdmin();
  if (!Array.isArray(keys) || keys.length > 5000) return { ok: false, error: "Too many projects" };
  const supa = await serverClient();
  const ids = new Map<string, string>();
  for (let i = 0; i < keys.length; i += 200) {
    const { data, error } = await supa.from("market_projects").select("id, key").in("key", keys.slice(i, i + 200).map(String));
    if (error) return { ok: false, error: error.message };
    for (const r of data ?? []) ids.set(r.id, r.key);
  }
  const out: Record<string, UnitLite[]> = {};
  const all = [...ids.keys()];
  for (let i = 0; i < all.length; i += 200) {
    const { data, error } = await allRows((a, b) => supa.from("market_units")
      .select("market_project_id, phase, unit_type, category, bedrooms, bua_from, bua_to, price_from")
      .in("market_project_id", all.slice(i, i + 200)).order("market_project_id").order("sort_order").range(a, b));
    if (error) return { ok: false, error: error.message };
    for (const u of (data ?? []) as any[]) {
      const k = ids.get(u.market_project_id)!;
      (out[k] ??= []).push({
        phase: u.phase, unit_type: u.unit_type, category: u.category, bedrooms: u.bedrooms,
        bua_from: u.bua_from == null ? null : Number(u.bua_from), bua_to: u.bua_to == null ? null : Number(u.bua_to),
        price_from: u.price_from == null ? null : Number(u.price_from),
      });
    }
  }
  return { ok: true, units: out };
}

export type UndoResult = { projects_removed: number; units: number; pages_restored: number; pages_deleted: number; pages_hidden: number; developers_deleted: number; areas_deleted: number };

/** Undo the latest price import (within 24 hours): the database puts back the copy it kept before the import. */
export async function undoImport(id: string): Promise<{ ok: boolean; result?: UndoResult; error?: string }> {
  await requireAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(String(id))) return { ok: false, error: "Unknown import" };
  const supa = await serverClient();
  const { data, error } = await supa.rpc("market_import_undo", { p_import: id });
  if (error) return { ok: false, error: error.message };
  refreshSite(); // the website pages changed back too
  return { ok: true, result: data as UndoResult };
}
