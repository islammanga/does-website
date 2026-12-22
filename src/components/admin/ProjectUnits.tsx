"use client";
// Project page (design: PortalProject): the units table with ticks, the quick calculator
// for the first ticked unit, and the dark bar that sends the ticked units to a client.
// The three share the ticked units through a small in-page store.
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { instalments, mainOption, parsePlan, planLong } from "@/lib/market/plan";
import { Ic } from "./PortalIcons";

export type UnitRow = {
  id: string; type: string; phase: string; category: string; categoryLabel: string; beds: number | null;
  bua: [number | null, number | null]; garden: [number | null, number | null]; land: [number | null, number | null];
  price: [number | null, number | null]; ppm: [number | null, number | null]; finishing: string; plan: string;
};

let ticked: string[] = [];
const subs = new Set<() => void>();
const setTicked = (v: string[]) => { ticked = v; subs.forEach((f) => f()); };
const useTicked = () => useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, () => ticked, () => ticked);

const egp = (n: number | null | undefined) => (n == null ? "—" : `EGP ${Math.round(n).toLocaleString("en-US")}`);
const rng = (a: [number | null, number | null], f: (n: number) => string, g: (n: number) => string = f) =>
  a[0] == null && a[1] == null ? "—" : a[0] == null || a[1] == null || a[0] === a[1] ? f((a[0] ?? a[1])!) : `${f(a[0])} – ${g(a[1])}`;
const m2 = (n: number) => `${Math.round(n).toLocaleString("en-US")} m²`;
const num = (n: number) => Math.round(n).toLocaleString("en-US");
const bedsTxt = (b: number | null) => (b == null ? "—" : b === 0 ? "Studio" : String(b));
export const unitTitle = (u: UnitRow) => [u.type, u.phase].filter(Boolean).join(" · ");

const SORTS = [["price", "Price: low to high"], ["price_desc", "Price: high to low"], ["size", "Size: small to large"]] as const;

export function UnitsTable({ units, updated }: { units: UnitRow[]; updated: string }) {
  const picks = useTicked();
  useEffect(() => () => setTicked([]), []); // leaving the project page forgets its ticks
  const [cat, setCat] = useState("all");
  const [sort, setSort] = useState<(typeof SORTS)[number][0]>("price");
  const cats = useMemo(() => [...new Map(units.map((u) => [u.category, u.categoryLabel])).entries()], [units]);
  const rows = useMemo(() => {
    const r = units.filter((u) => cat === "all" || u.category === cat);
    const p = (u: UnitRow) => u.price[0] ?? u.price[1] ?? Infinity;
    const s = (u: UnitRow) => u.bua[0] ?? u.bua[1] ?? Infinity;
    return [...r].sort((a, b) => (sort === "price" ? p(a) - p(b) : sort === "price_desc" ? (p(b) === Infinity ? -1 : p(a) === Infinity ? 1 : p(b) - p(a)) : s(a) - s(b)));
  }, [units, cat, sort]);
  const hasGarden = rows.some((u) => u.garden[0] != null);
  const hasLand = rows.some((u) => u.land[0] != null);
  const toggle = (id: string) => setTicked(picks.includes(id) ? picks.filter((x) => x !== id) : [...picks, id]);

  return (
    <section className="pp-card pu" aria-labelledby="pu-h">
      <div className="pu-top">
        <h2 id="pu-h">Units &amp; prices <small>{rows.length} of {units.length}</small></h2>
        <label className="pu-sort"><Ic.sort /><span className="sr-only">Sort units</span>
          <select value={sort} onChange={(e) => setSort(e.currentTarget.value as typeof sort)}>{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </label>
      </div>
      {cats.length > 1 && (
        <div className="pu-chips" role="group" aria-label="Unit type">
          <button type="button" className="chip" aria-pressed={cat === "all"} onClick={() => setCat("all")}>All types</button>
          {cats.map(([k, l]) => <button key={k} type="button" className="chip" aria-pressed={cat === k} onClick={() => setCat(cat === k ? "all" : k)}>{l}</button>)}
        </div>
      )}
      <div className="scroll">
        <table className="pu-table">
          <thead><tr>
            <th scope="col"><span className="sr-only">Select</span></th>
            <th scope="col">Unit</th><th scope="col" className="pu-wide">Beds</th><th scope="col" className="pu-wide">Size</th>
            {hasGarden && <th scope="col" className="pu-wide">Garden</th>}{hasLand && <th scope="col" className="pu-wide">Land</th>}
            <th scope="col" className="r">Price</th><th scope="col" className="r">Per m² (EGP)</th>
          </tr></thead>
          <tbody>
            {rows.map((u) => {
              const on = picks.includes(u.id);
              return (
                <tr key={u.id} className={on ? "on" : undefined} onClick={(e) => { if (!(e.target as HTMLElement).closest("input,a,button")) toggle(u.id); }}>
                  <td className="pu-tick"><input className="tick" type="checkbox" checked={on} onChange={() => toggle(u.id)} aria-label={`Select ${unitTitle(u)}, ${bedsTxt(u.beds)} beds`} /></td>
                  <td className="pu-unit"><b>{u.type}</b>{(u.phase || u.finishing) && <span className="pu-sub">{[u.phase, u.finishing].filter(Boolean).join(" · ")}</span>}
                    <span className="pu-sub pu-narrow">{[u.beds == null ? "" : u.beds === 0 ? "Studio" : `${u.beds} bed${u.beds === 1 ? "" : "s"}`, rng(u.bua, m2)].filter((x) => x && x !== "—").join(" · ")}</span></td>
                  <td className="pu-wide">{bedsTxt(u.beds)}</td>
                  <td className="nowrap pu-wide">{rng(u.bua, m2)}</td>
                  {hasGarden && <td className="nowrap pu-wide">{rng(u.garden, m2)}</td>}
                  {hasLand && <td className="nowrap pu-wide">{rng(u.land, m2)}</td>}
                  <td className="r pu-price">{u.price[0] == null && u.price[1] == null ? "On request" : rng(u.price, (n) => egp(n), num)}</td>
                  <td className="r nowrap pu-ppm">{rng(u.ppm, num)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="pu-note">Prices from the developer&rsquo;s sheet updated {updated}. Tick units to send them to a client.</p>
    </section>
  );
}

/** Down payment and quarterly instalment for the first ticked unit (or the lowest-priced one). */
export function QuickCalc({ units }: { units: UnitRow[] }) {
  const picks = useTicked();
  const first = units.find((u) => u.id === picks[0]);
  const cheapest = [...units].filter((u) => u.price[0] != null).sort((a, b) => a.price[0]! - b.price[0]!)[0];
  const u = first ?? cheapest;
  const opts = useMemo(() => (u ? parsePlan(u.plan).filter((o) => o.down != null) : []), [u]);
  const [pick, setPick] = useState<number | null>(null);
  if (!u || !opts.length) return null;
  const main = mainOption(opts);
  const idx = pick != null && pick < opts.length ? pick : Math.max(0, opts.indexOf(main!));
  const o = opts[idx];
  const r = instalments(u.price[0], o);
  if (!r) return null;
  return (
    <section className="pp-card qc" aria-labelledby="qc-h">
      <p className="lbl" id="qc-h">Quick calculator · {first ? u.type : "lowest price"}</p>
      {opts.length > 1 && (
        <label className="qc-plan"><span className="sr-only">Payment plan</span>
          <select value={idx} onChange={(e) => setPick(Number(e.currentTarget.value))}>
            {opts.map((x, i) => <option key={i} value={i}>{planLong(x)}</option>)}
          </select>
        </label>
      )}
      <div className="qc-n">
        <div><span>Down payment</span><b>{egp(r.down)}</b></div>
        {r.quarterly != null && <div><span>Every quarter</span><b className="acc">≈ {egp(r.quarterly)}</b></div>}
      </div>
      <p className="qc-note">
        {r.quarters ? `${r.quarters} quarters · ` : ""}on {egp(r.price)}{o.discount ? ` after ${o.discount}% off` : ""}{o.extra ? ` · plus ${o.extra}% in other payments` : ""} · before maintenance and club fees
      </p>
    </section>
  );
}

export function UnitBar({ units }: { units: UnitRow[] }) {
  const picks = useTicked();
  if (!picks.length) return null;
  const chosen = units.filter((u) => picks.includes(u.id));
  return (
    <div className="selbar" role="region" aria-label="Selected units">
      <p className="selbar-t"><b>{chosen.length} unit{chosen.length === 1 ? "" : "s"} selected</b><span>{chosen.map((u) => u.type).join(" · ")}</span></p>
      <button type="button" className="selbar-clear" onClick={() => setTicked([])}>Clear</button>
      <Link className="btn gold" href={`/dashboard/send?u=${picks.join(",")}`}><Ic.send /> Send to client</Link>
    </div>
  );
}

/** "Send to client" at the top: the ticked units, or the whole project when none are ticked. */
export function SendButton({ projectId }: { projectId: string }) {
  const picks = useTicked();
  return (
    <Link className="btn gold" href={picks.length ? `/dashboard/send?u=${picks.join(",")}` : `/dashboard/send?p=${projectId}`}>
      <Ic.send /> Send to client
    </Link>
  );
}
