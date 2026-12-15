// Dashboard filters: URL search params ⇄ arguments for the market_* database functions.
import { CATEGORIES } from "./normalize";

export type MarketFilters = {
  q?: string; list?: string; region?: string; destination?: string; category?: string; beds?: string;
  min?: string; max?: string; finishing?: string; status?: string; map?: string; fav?: string; sort?: string; view?: string; page?: string;
};

export const FILTER_KEYS = ["q", "list", "region", "destination", "category", "beds", "min", "max", "finishing", "status", "map", "fav", "sort"] as const;

export const PRICE_STEPS = [2, 3, 4, 5, 6, 7.5, 10, 12.5, 15, 20, 25, 30, 40, 50, 75, 100].map((m) => m * 1e6);
export const FINISHING = ["Fully Finished", "Semi Finished", "Flexi Finished", "Core & Shell"];
export const SORTS: [string, string][] = [["name", "Name A–Z"], ["price", "Price: low to high"], ["price_desc", "Price: high to low"], ["ppm", "Price per m²: low to high"], ["developer", "Developer A–Z"]];

const str = (v: unknown, max = 120) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const num = (v: unknown) => { const n = Number(v); return v && Number.isFinite(n) && n > 0 ? n : null; };

/** Arguments shared by market_match, market_search and market_export. */
export function filterArgs(f: MarketFilters) {
  const q = str(f.q, 80)?.replace(/[%_\\]/g, " ") ?? null;
  const beds = f.beds !== undefined && f.beds !== "" && /^\d$/.test(f.beds) ? Number(f.beds) : null;
  // Min above max (an easy slip in two dropdowns): read them the other way round.
  let lo = num(f.min), hi = num(f.max);
  if (lo !== null && hi !== null && lo > hi) [lo, hi] = [hi, lo];
  return {
    p_q: q,
    p_list: str(f.list, 200),
    p_region: str(f.region),
    p_destination: str(f.destination),
    p_category: f.category && CATEGORIES.includes(f.category) ? f.category : null,
    p_beds: beds,
    p_price_min: lo,
    p_price_max: hi,
    p_finishing: f.finishing && FINISHING.includes(f.finishing) ? f.finishing.replace(/ Finished$/, "").replace("Core & Shell", "Core") : null,
    p_status: f.status === "ready" || f.status === "under_construction" ? f.status : null,
    p_has_map: f.map === "1" ? true : null,
    p_favorites: f.fav === "1" ? true : null,
  };
}

export function sortArg(f: MarketFilters) {
  return SORTS.some(([k]) => k === f.sort) ? f.sort! : "name";
}

/** The current filters as a query string (without page/view unless given). */
export function filterQuery(f: MarketFilters, extra: Record<string, string | undefined> = {}) {
  const p = new URLSearchParams();
  for (const k of FILTER_KEYS) if (f[k]) p.set(k, f[k]!);
  for (const [k, v] of Object.entries(extra)) if (v) p.set(k, v); else p.delete(k);
  const s = p.toString();
  return s ? `?${s}` : "";
}

export const activeFilters = (f: MarketFilters) => FILTER_KEYS.filter((k) => k !== "sort" && k !== "fav" && f[k]).length;
