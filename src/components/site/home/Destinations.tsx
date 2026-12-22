"use client";
// "Choose your destination": five tall panels; the one hovered, focused or tapped opens wide.
import Link from "next/link";
import { useState } from "react";

export type Panel = { key: string; href: string; name: string; info: string; num: string; img?: string | null };

export function Destinations({ panels, explore }: { panels: Panel[]; explore: string }) {
  const [on, setOn] = useState(1); // New Capital open first, as in the design
  return (
    <div className="pn-wrap">
      {panels.map((p, i) => (
        <Link key={p.key} href={p.href} className={`pn${i === on ? " on" : ""}`}
          onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)}>
          {p.img ? <img src={p.img} alt="" loading="lazy" /> : <span className="pn-ph" aria-hidden="true" />}
          <span className="pn-shade" aria-hidden="true" />
          <span className="pn-text">
            <span className="pn-num" aria-hidden="true">{p.num}</span>
            <span className="pn-name">{p.name}</span>
            <span className="pn-info">{p.info} · {explore} <span className="arr" aria-hidden="true">→</span></span>
          </span>
        </Link>
      ))}
    </div>
  );
}
