// Shared by the compare page and the proposal PDF: loads 2–4 market projects
// and works out the figures that are compared.
import type { SupabaseClient } from "@supabase/supabase-js";
import { MAX_COMPARE } from "./compare";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const STATUS: Record<string, string> = { ready: "Ready to move", under_construction: "Under construction" };

type Unit = Record<string, any>;
const nums = (units: Unit[], a: string, b?: string) =>
  units.flatMap((u) => [u[a], b ? u[b] : null]).filter((x) => x != null).map(Number);
const lo = (a: number[]) => (a.length ? Math.min(...a) : null);
const hi = (a: number[]) => (a.length ? Math.max(...a) : null);

/** "a,b,c" from the address bar → up to 4 valid, distinct ids. */
export function parseIds(raw: string | undefined) {
  return [...new Set((raw ?? "").split(",").map((s) => s.trim()).filter((s) => UUID.test(s)))].slice(0, MAX_COMPARE);
}

export async function loadCompare(supa: SupabaseClient, ids: string[]) {
  const { data } = await supa
    .from("market_projects")
    .select("*, units:market_units(*), site:projects(id, slug, is_published, cover_image_url)")
    .in("id", ids)
    .order("sort_order", { referencedTable: "market_units" });
  const projects = ids.map((id) => (data ?? []).find((p) => p.id === id)).filter(Boolean) as any[];
  const cols = projects.map((p) => {
    const units = (p.units ?? []) as Unit[];
    const plans = [...new Set(units.map((u) => u.payment_plan || p.payment_plan).filter(Boolean))] as string[];
    const cats = new Map<string, number>();
    for (const u of units) cats.set(u.category, (cats.get(u.category) ?? 0) + 1);
    return {
      p, units, plans, cats, site: Array.isArray(p.site) ? p.site[0] : p.site,
      priceMin: lo(nums(units, "price_from")), priceMax: hi(nums(units, "price_from", "price_to")),
      ppmMin: lo(nums(units, "ppm_from")), ppmMax: hi(nums(units, "ppm_from", "ppm_to")),
      buaMin: lo(nums(units, "bua_from")), buaMax: hi(nums(units, "bua_from", "bua_to")),
      bedMin: lo(nums(units, "bedrooms")), bedMax: hi(nums(units, "bedrooms")),
    };
  });
  const best = (k: "priceMin" | "ppmMin") => {
    const v = cols.map((c) => c[k]).filter((x): x is number => x != null);
    return v.length > 1 ? Math.min(...v) : null;
  };
  const updated = projects.map((p) => p.updated_at as string).sort().pop() ?? null;
  return { cols, bestPrice: best("priceMin"), bestPpm: best("ppmMin"), updated };
}

export type CompareCol = Awaited<ReturnType<typeof loadCompare>>["cols"][number];
export const areaText = (p: any) => [p.destination, p.region].filter((x: string, i: number, a: string[]) => x && a.indexOf(x) === i).join(", ");
