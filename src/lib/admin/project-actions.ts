"use server";
import { refreshSite } from "@/lib/cache";
import { requireAdmin } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { allRows } from "@/lib/supabase/all-rows";

const UUID = /^[0-9a-f-]{36}$/i;

/** The Home page / Published switches on the projects list. */
export async function setProjectFlag(id: string, field: "is_featured" | "is_published", on: boolean): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  if (!UUID.test(id) || !["is_featured", "is_published"].includes(field)) return { ok: false, error: "Not allowed" };
  const supa = await serverClient();
  const { error } = await supa.from("projects").update({ [field]: !!on }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  refreshSite();
  return { ok: true };
}

/**
 * Drag-to-reorder on one page of the projects list. The whole list is renumbered
 * 10, 20, 30… in the order it is shown (sort_order, then name), with this page's rows
 * put in their new order at `offset`. Only rows whose number changes are written.
 */
export async function reorderProjects(pageIds: string[], offset: number): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  if (!Array.isArray(pageIds) || pageIds.length > 100 || !pageIds.every((x) => UUID.test(x)) || !Number.isInteger(offset) || offset < 0) {
    return { ok: false, error: "Not allowed" };
  }
  const supa = await serverClient();
  const { data, error } = await allRows((a, b) => supa.from("projects").select("id, sort_order").order("sort_order").order("name_en").order("id").range(a, b));
  if (error) return { ok: false, error: error.message };
  const all = (data ?? []) as { id: string; sort_order: number | null }[];
  const page = all.slice(offset, offset + pageIds.length).map((x) => x.id);
  if (page.length !== pageIds.length || [...page].sort().join() !== [...pageIds].sort().join()) {
    return { ok: false, error: "The list changed meanwhile. Reload the page and try again." };
  }
  const ids = [...all.slice(0, offset).map((x) => x.id), ...pageIds, ...all.slice(offset + pageIds.length).map((x) => x.id)];
  const current = new Map(all.map((x) => [x.id, x.sort_order]));
  for (const [i, id] of ids.entries()) {
    const n = (i + 1) * 10;
    if (current.get(id) === n) continue;
    const { error: e } = await supa.from("projects").update({ sort_order: n }).eq("id", id);
    if (e) return { ok: false, error: e.message };
  }
  refreshSite();
  return { ok: true };
}
