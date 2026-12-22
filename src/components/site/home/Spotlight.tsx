"use client";
// "The names behind the buildings": one partner developer at a time, moving on every
// 6 seconds (a copper bar fills under the current name). Choosing a name stops the turning.
import Link from "next/link";
import { useEffect, useState } from "react";

export type Partner = { key: string; href: string; name: string; num: string; logo?: string | null; dark?: boolean; projects: string; where: string };
type T = { partner: string; onDose: string; viewProjects: string };

export function Spotlight({ items, t }: { items: Partner[]; t: T }) {
  const [on, setOn] = useState(0);
  const [auto, setAuto] = useState(true);

  useEffect(() => {
    if (!auto || items.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setOn((n) => (n + 1) % items.length), 6000);
    return () => clearInterval(id);
  }, [auto, items.length]);

  if (!items.length) return null;
  return (
    <div className="spot-box">
      <div className="spot-stage">
        {items.map((p, i) => (
          <div key={p.key} className={`spot${i === on ? " on" : ""}`} aria-hidden={i !== on || undefined}>
            <div className="spot-head">
              <div className={`plaque${p.logo && p.dark ? " dark" : ""}`}>
                {p.logo ? <img src={p.logo} alt={p.name} loading="lazy" /> : <span>{p.name}</span>}
              </div>
              <span className="spot-name">
                <span className="label label--accent">{t.partner.replace("{n}", p.num)}</span>
                <span className="spot-title">{p.name}</span>
              </span>
            </div>
            {p.projects && (
              <div className="spot-on">
                <span className="label">{t.onDose}</span>
                <span className="spot-projects">{p.projects}</span>
                {p.where && <span className="spot-where">{p.where}</span>}
              </div>
            )}
            <Link href={p.href} className="lk-line" tabIndex={i === on ? undefined : -1}>{t.viewProjects} <span className="arr" aria-hidden="true">→</span></Link>
          </div>
        ))}
      </div>
      <div className="spot-tabs">
        {items.map((p, i) => (
          <button key={p.key} type="button" className="ptab" aria-pressed={i === on} onClick={() => { setOn(i); setAuto(false); }}>
            <span><span className="ptab-num">{p.num}</span>{p.name}</span>
            <span className="ptab-arr" aria-hidden="true">→</span>
            {i === on && <span key={`${on}-${auto}`} className={`pbar${auto ? " run" : ""}`} aria-hidden="true" />}
          </button>
        ))}
      </div>
    </div>
  );
}
