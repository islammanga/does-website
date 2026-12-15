"use client";
// Gallery photos in order: drag to reorder (or use the arrow buttons), remove, or make one the cover.
// The order is sent as hidden <input name="<field>__keep"> values, in order.
import { useRef, useState } from "react";
import { markDirty } from "./DirtyGuard";

type Item = { path: string; url: string; removed: boolean };

export function GalleryEditor({ name, items: initial, coverPath, coverUrl }: {
  name: string; items: { path: string; url: string }[]; coverPath?: string | null; coverUrl?: string;
}) {
  const [items, setItems] = useState<Item[]>(initial.map((x) => ({ ...x, removed: false })));
  const [cover, setCover] = useState<string>(""); // gallery path chosen as the new cover
  const [drag, setDrag] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const changed = () => markDirty(box.current);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    setItems((xs) => { const c = [...xs]; const [it] = c.splice(from, 1); c.splice(to, 0, it); return c; });
    changed();
  };
  const toggle = (k: number) => {
    if (items[k].path === cover) setCover("");
    setItems((xs) => xs.map((x, i) => (i === k ? { ...x, removed: !x.removed } : x)));
    changed();
  };
  const makeCover = (p: string) => { setCover((c) => (c === p ? "" : p)); changed(); };

  if (!items.length) return null;
  return (
    <div ref={box} className="gal-edit">
      <p className="help" style={{ margin: "4px 0 10px" }}>Drag photos to change their order, or use the arrows. The first photo shows first on the website.</p>
      <input type="hidden" name={`${name}__cover`} value={cover} />
      <input type="hidden" name={`${name}__oldcover`} value={coverPath ?? ""} />
      <ol className="gal-list">
        {items.map((it, k) => (
          <li
            key={it.path}
            className={`${it.removed ? "removed" : ""}${drag === k ? " dragging" : ""}${cover === it.path ? " is-cover" : ""}`}
            draggable
            onDragStart={(e) => { setDrag(k); e.dataTransfer.effectAllowed = "move"; }}
            onDragOver={(e) => { e.preventDefault(); if (drag !== null && drag !== k) { move(drag, k); setDrag(k); } }}
            onDragEnd={() => setDrag(null)}
          >
            {!it.removed && <input type="hidden" name={`${name}__keep`} value={it.path} />}
            <img src={it.url} alt={`Photo ${k + 1}`} draggable={false} />
            <span className="gal-num">{k + 1}</span>
            {cover === it.path && <span className="gal-tag">New cover</span>}
            {it.removed && <span className="gal-tag red">Will be removed</span>}
            <div className="gal-tools">
              <button type="button" onClick={() => move(k, k - 1)} disabled={k === 0} aria-label={`Move photo ${k + 1} earlier`}>←</button>
              <button type="button" onClick={() => move(k, k + 1)} disabled={k === items.length - 1} aria-label={`Move photo ${k + 1} later`}>→</button>
              {!it.removed && <button type="button" onClick={() => makeCover(it.path)} aria-pressed={cover === it.path}>{cover === it.path ? "Undo cover" : "Set as cover"}</button>}
              <button type="button" onClick={() => toggle(k)}>{it.removed ? "Keep" : "Remove"}</button>
            </div>
          </li>
        ))}
      </ol>
      {cover && <p className="help">When you save, this photo becomes the cover{coverUrl ? " and the current cover moves into the gallery in its place" : ""}.</p>}
    </div>
  );
}
