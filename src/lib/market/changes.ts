// What a new price sheet changes, unit by unit, shown on the import page before anything is saved.
// The database keeps the same lists when the import runs (supabase/19-price-changes.sql).
import type { MarketProject } from "./normalize";

export type UnitLite = {
  phase: string | null; unit_type: string | null; category: string | null; bedrooms: number | null;
  bua_from: number | null; bua_to: number | null; price_from: number | null;
};
export type ChangeKind = "new" | "up" | "down" | "sold";
export type Change = {
  kind: ChangeKind; project: string; unit: string; beds: number | null; size: number | null;
  was: number | null; now: number | null;
};

/** How a unit is recognised from one sheet to the next. Must match public.market_unit_key in 19-price-changes.sql. */
export function unitKey(u: Pick<UnitLite, "phase" | "unit_type" | "category" | "bedrooms" | "bua_from">) {
  const t = (s: string | null | undefined) => (s ?? "").replace(/^ +| +$/g, "").toLowerCase();
  const size = u.bua_from == null || Number.isNaN(Number(u.bua_from)) ? "" : String(Math.round(Number(u.bua_from) * 100) / 100);
  return [t(u.phase), t(u.unit_type), (u.category || "other").toLowerCase(), u.bedrooms == null ? "" : String(u.bedrooms), size].join("|");
}

const label = (u: UnitLite) => [u.phase, u.unit_type].filter((x) => x && String(x).trim()).join(" · ") || "Unit";

/**
 * `before`: the units on the site now, by project key. `removed`: keys of projects that the import
 * will take off (their units count as sold). Units are matched by unitKey; the first of duplicates wins,
 * as in the database.
 */
export function computeChanges(projects: MarketProject[], before: Record<string, UnitLite[]>, removed: { key: string; name: string }[]) {
  const rows: Change[] = [];
  for (const p of projects) {
    const old = new Map<string, UnitLite>();
    for (const u of before[p.key] ?? []) { const k = unitKey(u); if (!old.has(k)) old.set(k, u); }
    const seen = new Set<string>();
    for (const u of p.units) {
      const k = unitKey(u);
      if (seen.has(k)) continue;
      seen.add(k);
      const o = old.get(k);
      const base = { project: p.name, unit: label(u), beds: u.bedrooms, size: u.bua_from };
      if (!o) rows.push({ kind: "new", ...base, was: null, now: u.price_from });
      else if (o.price_from != null && u.price_from != null && Number(o.price_from) !== u.price_from) {
        rows.push({ kind: u.price_from > Number(o.price_from) ? "up" : "down", ...base, was: Number(o.price_from), now: u.price_from });
      }
    }
    for (const o of before[p.key] ?? []) {
      if (!seen.has(unitKey(o))) rows.push({ kind: "sold", project: p.name, unit: label(o), beds: o.bedrooms, size: o.bua_from, was: o.price_from, now: null });
    }
  }
  for (const r of removed) {
    for (const o of before[r.key] ?? []) rows.push({ kind: "sold", project: r.name, unit: label(o), beds: o.bedrooms, size: o.bua_from, was: o.price_from, now: null });
  }
  const order: Record<ChangeKind, number> = { new: 0, up: 1, down: 2, sold: 3 };
  rows.sort((a, b) => order[a.kind] - order[b.kind] || a.project.localeCompare(b.project));
  const ups = rows.filter((r) => r.kind === "up" || r.kind === "down");
  const avg = ups.length ? ups.reduce((n, r) => n + (r.now! - r.was!) / r.was!, 0) / ups.length : 0;
  return {
    rows,
    counts: { all: rows.length, new: rows.filter((r) => r.kind === "new").length, up: rows.filter((r) => r.kind === "up").length, down: rows.filter((r) => r.kind === "down").length, sold: rows.filter((r) => r.kind === "sold").length },
    avgMove: avg,
    projects: new Set(rows.map((r) => r.project)).size,
  };
}
