"use client";
// "Six questions we ask before you sign": cards that turn over on hover, or on tap/Enter, to show why
// each question matters. The answer is always in the page for screen readers.
import { useState } from "react";

export function Checklist({ items, why, check, nums }: { items: { q: string; a: string }[]; why: string; check: string; nums: string[] }) {
  const [open, setOpen] = useState(-1);
  return (
    <div className="ck">
      {items.map((x, i) => (
        <button key={i} type="button" className={`ck-card${open === i ? " on" : ""}`} aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>
          <span className="ck-in">
            <span className="ck-face ck-front">
              <span className="ck-top"><i className="num">{nums[i]}</i><span className="ck-turn" aria-hidden="true">↻</span></span>
              <b>{x.q}</b>
            </span>
            <span className="ck-face ck-back">
              <span className="label">{why}</span>
              <span className="ck-a">{x.a}</span>
              <span className="ck-check">✓ {check}</span>
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}
