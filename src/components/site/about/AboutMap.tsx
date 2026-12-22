"use client";
// "From the Capital to the sea": a drawn map of northern Egypt with the five destinations.
// The pins are for the mouse; the row of buttons under the map does the same for keyboards and
// screen readers. The map itself is geography, so it is not mirrored in Arabic.
import { useState } from "react";
import Link from "next/link";

export type MapDest = {
  key: string; name: string; kicker: string; blurb: string; href: string; allLabel: string;
  projects: { name: string; href: string }[];
};
type T = { mapCover: string; mapSea: string; mapGulf: string; mapNile: string; mapCairo: string; mapLabel: string; mapNone: string };

// Pin and label positions on the 1000 × 600 drawing (design/source/About.dc.html).
const POS: Record<string, { x: number; y: number; lx: number; ly: number; anchor: "start" | "middle" | "end" }> = {
  "north-coast": { x: 300, y: 104, lx: 300, ly: 150, anchor: "middle" },
  "west-cairo": { x: 500, y: 296, lx: 486, ly: 300, anchor: "end" },
  "new-cairo": { x: 618, y: 312, lx: 618, ly: 352, anchor: "middle" },
  "new-capital": { x: 690, y: 300, lx: 702, ly: 268, anchor: "start" },
  "ain-sokhna": { x: 808, y: 330, lx: 826, ly: 336, anchor: "start" },
};

export function AboutMap({ dests, t }: { dests: MapDest[]; t: T }) {
  const [sel, setSel] = useState("new-capital");
  const d = dests.find((x) => x.key === sel) ?? dests[0];
  return (
    <div className="am">
      <div className="am-map">
        <svg viewBox="0 0 1000 600" role="img" aria-label={t.mapLabel}>
          <defs>
            <pattern id="am-grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#E6DDCD" strokeWidth="1" /></pattern>
            <radialGradient id="am-glow"><stop offset="0" stopColor="rgba(210,140,89,0.35)" /><stop offset="1" stopColor="rgba(210,140,89,0)" /></radialGradient>
          </defs>
          <rect width="1000" height="600" fill="url(#am-grid)" />
          <path d="M0 40 L1000 40 L1000 60 C 900 58, 820 66, 760 70 C 700 74, 660 92, 620 96 C 580 100, 540 84, 500 88 C 420 96, 340 104, 260 108 C 170 112, 80 118, 0 122 Z" fill="rgba(120,150,152,0.14)" />
          <path className="am-draw" pathLength={1} d="M0 122 C 80 118, 170 112, 260 108 C 340 104, 420 96, 500 88 C 540 84, 580 100, 620 96 C 660 92, 700 74, 760 70 C 820 66, 900 58, 1000 60" fill="none" stroke="#8E7A62" strokeWidth="1.4" />
          <path d="M780 70 C 790 140, 800 210, 812 300 C 822 380, 840 470, 870 600 L 1000 600 L 1000 60 Z" fill="rgba(120,150,152,0.14)" />
          <path className="am-draw" pathLength={1} style={{ animationDelay: ".3s" }} d="M780 70 C 790 140, 800 210, 812 300 C 822 380, 840 470, 870 600" fill="none" stroke="#8E7A62" strokeWidth="1.4" />
          <path className="am-draw" pathLength={1} style={{ animationDelay: ".5s" }} d="M585 600 C 580 520, 575 420, 578 300 C 580 240, 560 180, 520 120 M578 300 C 590 230, 610 170, 640 110" fill="none" stroke="#7E9C9E" strokeWidth="2" />
          <text x="120" y="80" className="am-sea">{t.mapSea}</text>
          <text x="870" y="380" className="am-sea" transform="rotate(78 870 380)">{t.mapGulf}</text>
          <text x="548" y="470" className="am-sea am-nile" transform="rotate(-88 548 470)">{t.mapNile}</text>
          <circle cx="578" cy="300" r="4" fill="#5E574F" />
          <text x="560" y="330" className="am-cairo">{t.mapCairo}</text>
          {dests.map((x) => {
            const p = POS[x.key];
            if (!p) return null;
            const on = x.key === d.key;
            return <path key={`r${x.key}`} d={`M578 300 Q ${(578 + p.x) / 2} ${Math.min(300, p.y) - 40} ${p.x} ${p.y}`} fill="none" stroke={on ? "#D28C59" : "#CBB89B"} strokeWidth={on ? 1.8 : 1} strokeDasharray="3 7" />;
          })}
          {dests.map((x) => {
            const p = POS[x.key];
            if (!p) return null;
            const on = x.key === d.key;
            return (
              <g key={x.key} className="am-pin" onClick={() => setSel(x.key)} aria-hidden="true">
                <circle cx={p.x} cy={p.y} r="40" fill="url(#am-glow)" opacity={on ? 1 : 0} />
                <circle cx={p.x} cy={p.y} r={on ? 12 : 8} fill={on ? "#D28C59" : "#F6F1E8"} stroke="#8E5328" strokeWidth="1.4" />
                <circle cx={p.x} cy={p.y} r="3.5" fill={on ? "#0E0D0B" : "#D28C59"} />
                <text x={p.lx} y={p.ly} textAnchor={p.anchor} className="am-lab" fontSize={on ? 26 : 22}>{x.name}</text>
              </g>
            );
          })}
          <g transform="translate(70 520)" aria-hidden="true"><path d="M0 0 L10 -34 L20 0 L10 -8 Z" fill="#D28C59" /><text x="10" y="18" textAnchor="middle" className="am-n">N</text></g>
        </svg>
        <div className="am-chips" role="group" aria-label={t.mapLabel}>
          {dests.map((x) => <button key={x.key} type="button" className="bk-chip" aria-pressed={x.key === d.key} onClick={() => setSel(x.key)}>{x.name}</button>)}
        </div>
      </div>

      <div className="am-panel" key={d.key} aria-live="polite">
        <span className="kicker">{d.kicker}</span>
        <b className="am-name">{d.name}</b>
        <p>{d.blurb}</p>
        <span className="label">{t.mapCover}</span>
        {d.projects.length ? (
          <ul>{d.projects.map((x) => <li key={x.href}><Link href={x.href}>{x.name}<span className="arr" aria-hidden="true">→</span></Link></li>)}</ul>
        ) : <p className="am-none">{t.mapNone}</p>}
        <Link href={d.href} className="btn btn-outline">{d.allLabel} <span className="arr" aria-hidden="true">→</span></Link>
      </div>
    </div>
  );
}
