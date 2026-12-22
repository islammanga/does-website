"use client";
// Picked projects: up to 4 market projects, kept in this browser (localStorage)
// while the partner moves between pages. CompareToggle ticks one;
// CompareBar shows the picks with Compare and Send to client.
import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ic } from "./PortalIcons";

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

/** The tick on a project card (Find) or "Select" on a project page: adds the project to the picks. */
export function CompareToggle({ id, name, withText = false }: { id: string; name: string; withText?: boolean }) {
  const picks = usePicks();
  const on = picks.some((p) => p.id === id);
  const full = !on && picks.length >= MAX_COMPARE;
  return (
    <label className={withText ? "btn light pick-btn" : "pick"} title={full ? `You can pick up to ${MAX_COMPARE} projects at a time` : undefined}>
      <input
        type="checkbox"
        checked={on}
        disabled={full}
        onChange={() => write(on ? picks.filter((p) => p.id !== id) : [...picks, { id, name }])}
      />
      <span className={withText ? "" : "sr-only"}>{withText ? (on ? "Selected" : "Select") : `Select ${name}`}</span>
    </label>
  );
}

/** The dark bar at the bottom once projects are ticked: Compare (2+) and Send to client. */
export function CompareBar() {
  const picks = usePicks();
  if (!picks.length) return null;
  const ids = picks.map((p) => p.id).join(",");
  return (
    <div className="selbar" role="region" aria-label="Selected projects">
      <p className="selbar-t"><b>{picks.length} selected</b><span>{picks.map((p) => p.name).join(" · ")}</span></p>
      <button type="button" className="selbar-clear" onClick={() => write([])}>Clear</button>
      {picks.length >= 2 && <Link className="btn light sm" href={`/dashboard/compare?ids=${ids}`}>Compare</Link>}
      <Link className="btn gold" href={`/dashboard/send?p=${ids}`}><Ic.send /> Send to client</Link>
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
