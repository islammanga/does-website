"use client";
// Admin list table. When reordering is allowed, rows can be dragged (or moved with the
// arrow buttons) and the new order is saved with one click.
import Link from "next/link";
import { useState, useTransition } from "react";

type R = { id: string; href: string; cells: React.ReactNode[]; label: string };

export function SortableTable({ headers, rows: initial, linkText, reorder, emptyText }: {
  headers: string[]; rows: R[]; linkText: string; emptyText: string;
  reorder?: (ids: string[]) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [rows, setRows] = useState(initial);
  const [drag, setDrag] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();

  const move = (from: number, to: number) => {
    if (to < 0 || to >= rows.length || from === to) return;
    setRows((xs) => { const c = [...xs]; const [it] = c.splice(from, 1); c.splice(to, 0, it); return c; });
    setDirty(true); setMsg("");
  };
  const save = () => start(async () => {
    const res = await reorder!(rows.map((r) => r.id));
    setMsg(res.ok ? "Order saved." : `Could not save the order: ${res.error}`);
    if (res.ok) setDirty(false);
  });

  return (
    <>
      {reorder && (dirty || msg) && (
        <div className="reorder-bar" role="status">
          {dirty ? <span>The order has changed.</span> : <span>{msg}</span>}
          {dirty && <button className="btn gold" type="button" onClick={save} disabled={pending}>{pending ? "Saving…" : "Save order"}</button>}
          {dirty && !pending && <button className="btn light" type="button" onClick={() => { setRows(initial); setDirty(false); }}>Undo</button>}
        </div>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {reorder && <th scope="col"><span className="sr-only">Order</span></th>}
              {headers.map((h) => <th key={h} scope="col">{h}</th>)}
              <th scope="col"><span className="sr-only">Edit</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, k) => (
              <tr
                key={row.id}
                className={drag === k ? "dragging" : undefined}
                draggable={!!reorder}
                onDragStart={reorder ? (e) => { setDrag(k); e.dataTransfer.effectAllowed = "move"; } : undefined}
                onDragOver={reorder ? (e) => { e.preventDefault(); if (drag !== null && drag !== k) { move(drag, k); setDrag(k); } } : undefined}
                onDragEnd={reorder ? () => setDrag(null) : undefined}
              >
                {reorder && (
                  <td className="handle-cell">
                    <span className="handle" aria-hidden="true" title="Drag to reorder">⋮⋮</span>
                    <button type="button" className="mini" onClick={() => move(k, k - 1)} disabled={k === 0} aria-label={`Move ${row.label} up`}>↑</button>
                    <button type="button" className="mini" onClick={() => move(k, k + 1)} disabled={k === rows.length - 1} aria-label={`Move ${row.label} down`}>↓</button>
                  </td>
                )}
                {row.cells.map((c, i) => <td key={i}>{c}</td>)}
                <td style={{ textAlign: "end" }}><Link href={row.href}>{linkText} →</Link></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={headers.length + (reorder ? 2 : 1)} className="sub">{emptyText}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
