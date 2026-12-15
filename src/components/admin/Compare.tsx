"use client";
// "Compare" picks: up to 4 market projects, kept in this browser (localStorage)
// while the partner moves between pages. CompareToggle adds/removes one;
// CompareBar shows the picks and opens /dashboard/compare?ids=….
import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { MAX_COMPARE } from "@/lib/market/compare";
type Pick = { id: string; name: string };
const KEY = "dose-compare";
const EVENT = "dose-compare-change";

function read(): Pick[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.slice(0, MAX_COMPARE) : []; } catch { return []; }
}
let cache = "";
let parsed: Pick[] = [];
function snapshot(): Pick[] {
  const raw = typeof window === "undefined" ? "[]" : localStorage.getItem(KEY) ?? "[]";
  if (raw !== cache) { cache = raw; parsed = read(); }
  return parsed;
}
const EMPTY: Pick[] = [];
function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener("storage", cb); };
}
function write(v: Pick[]) {
  localStorage.setItem(KEY, JSON.stringify(v.slice(0, MAX_COMPARE)));
  window.dispatchEvent(new Event(EVENT));
}
export function usePicks() { return useSyncExternalStore(subscribe, snapshot, () => EMPTY); }
export const comparePicks = { set: write, clear: () => write([]) };

export function CompareToggle({ id, name, withText = false }: { id: string; name: string; withText?: boolean }) {
  const picks = usePicks();
  const on = picks.some((p) => p.id === id);
  const full = !on && picks.length >= MAX_COMPARE;
  return (
    <label className={`cmp-toggle${withText ? " btn light" : ""}`} title={full ? `You can compare up to ${MAX_COMPARE} projects` : undefined}>
      <input
        type="checkbox"
        checked={on}
        disabled={full}
        onChange={() => write(on ? picks.filter((p) => p.id !== id) : [...picks, { id, name }])}
      />
      <span className={withText ? "" : "sr-only"}>{withText ? "Compare" : `Compare ${name}`}</span>
    </label>
  );
}

export function CompareBar() {
  const picks = usePicks();
  if (!picks.length) return null;
  return (
    <div className="cmp-bar" role="region" aria-label="Projects to compare">
      <span className="cmp-names">
        <b>Compare ({picks.length}/{MAX_COMPARE}):</b>{" "}
        {picks.map((p) => (
          <span key={p.id} className="cmp-chip">
            {p.name}
            <button type="button" aria-label={`Remove ${p.name}`} onClick={() => write(picks.filter((x) => x.id !== p.id))}>×</button>
          </span>
        ))}
      </span>
      <span className="cmp-actions">
        {picks.length < 2 ? <span className="sub">Pick at least 2</span>
          : <Link className="btn gold" href={`/dashboard/compare?ids=${picks.map((p) => p.id).join(",")}`}>Compare now</Link>}
        <button type="button" className="btn light" onClick={() => write([])}>Clear</button>
      </span>
    </div>
  );
}

/** On /dashboard/compare without ids: open the picks saved in this browser, if any. */
export function OpenSavedPicks() {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    const picks = read();
    if (picks.length >= 2) router.replace(`/dashboard/compare?ids=${picks.map((p) => p.id).join(",")}`);
    else setChecked(true);
  }, [router]);
  return checked ? null : <p className="sub" role="status">Loading…</p>;
}

/** On the compare page: keep the browser's picks in step with what is shown. */
export function SyncPicks({ picks }: { picks: Pick[] }) {
  useEffect(() => { write(picks); }, [picks]);
  return null;
}
