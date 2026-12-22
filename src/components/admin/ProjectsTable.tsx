"use client";
// Projects list (design: AdminProjects). Home page / Published switches save at once;
// rows can be dragged (or moved with the arrow keys on the handle) to change the order on the website.
import Link from "next/link";
import { useState, useTransition } from "react";
import { reorderProjects, setProjectFlag } from "@/lib/admin/project-actions";
import { Ic } from "./PortalIcons";

export type ProjectRow = {
  id: string; name: string; developer: string; area: string; status: string; statusLabel: string;
  from: string; units: number | null; updated: string; thumb: string | null; flags: string[];
  is_featured: boolean; is_published: boolean;
};

function Switch({ id, field, on: initial, label }: { id: string; field: "is_featured" | "is_published"; on: boolean; label: string }) {
  return <ToggleSwitch on={initial} label={label} save={setProjectFlag.bind(null, id, field)} />;
}

/** A switch that saves at once and flips back if saving fails. */
export function ToggleSwitch({ on: initial, label, save, disabled }: { on: boolean; label: string; save: (on: boolean) => Promise<{ ok: boolean; error?: string }>; disabled?: boolean }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const flip = () => {
    const next = !on;
    setOn(next); setErr("");
    start(async () => {
      const res = await save(next);
      if (!res.ok) { setOn(!next); setErr(res.error ?? "Not saved"); }
    });
  };
  return (
    <>
      <button type="button" role="switch" aria-checked={on} aria-label={label} className="sw" onClick={flip} disabled={pending || disabled} title={err || undefined} />
      {err && <span className="sw-err" role="alert">Not saved: {err}</span>}
    </>
  );
}

export function ProjectsTable({ rows: initial, offset, canReorder }: { rows: ProjectRow[]; offset: number; canReorder: boolean }) {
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
    const res = await reorderProjects(rows.map((r) => r.id), offset);
    setMsg(res.ok ? "Order saved. The website shows the new order." : `The order wasn’t saved: ${res.error}`);
    if (res.ok) setDirty(false);
  });

  return (
    <>
      {canReorder && (dirty || msg) && (
        <div className="reorder-bar" role="status">
          <span>{dirty ? "The order has changed." : msg}</span>
          {dirty && <button className="btn gold sm" type="button" onClick={save} disabled={pending}>{pending ? "Saving…" : "Save order"}</button>}
          {dirty && !pending && <button className="btn light sm" type="button" onClick={() => { setRows(initial); setDirty(false); }}>Undo</button>}
        </div>
      )}
      <div className="scroll">
        <table className="apl-table">
          <thead>
            <tr>
              {canReorder && <th scope="col"><span className="sr-only">Order</span></th>}
              <th scope="col">Project</th><th scope="col" className="apl-opt">Area</th><th scope="col">Status</th>
              <th scope="col" className="apl-opt">From</th><th scope="col" className="apl-opt">Units</th><th scope="col" className="apl-opt">Updated</th>
              <th scope="col">Home page</th><th scope="col">Published</th><th scope="col"><span className="sr-only">Edit</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, k) => (
              <tr
                key={r.id}
                className={drag === k ? "dragging" : undefined}
                draggable={canReorder}
                onDragStart={canReorder ? (e) => { setDrag(k); e.dataTransfer.effectAllowed = "move"; } : undefined}
                onDragOver={canReorder ? (e) => { e.preventDefault(); if (drag !== null && drag !== k) { move(drag, k); setDrag(k); } } : undefined}
                onDragEnd={canReorder ? () => setDrag(null) : undefined}
              >
                {canReorder && (
                  <td className="apl-handle">
                    <button
                      type="button" className="apl-grip" aria-label={`Move ${r.name}: use the up and down arrow keys`} title="Drag to change the order"
                      onKeyDown={(e) => { if (e.key === "ArrowUp") { e.preventDefault(); move(k, k - 1); } if (e.key === "ArrowDown") { e.preventDefault(); move(k, k + 1); } }}
                    >⋮⋮</button>
                  </td>
                )}
                <td>
                  <div className="apl-name">
                    {r.thumb
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img className="apl-tile" src={r.thumb} alt="" loading="lazy" />
                      : <span className="apl-tile" aria-hidden="true">{r.name.trim()[0]?.toUpperCase()}</span>}
                    <span className="apl-nt">
                      <Link href={`/admin/projects/${r.id}`}>{r.name}</Link>
                      <small>{r.developer}</small>
                    </span>
                    {r.flags.map((f) => <span key={f} className="apl-flag">{f}</span>)}
                  </div>
                </td>
                <td className="apl-opt">{r.area}</td>
                <td><span className={`tag apl-st-${r.status}`}>{r.statusLabel}</span></td>
                <td className="apl-opt nowrap">{r.from}</td>
                <td className="apl-opt">{r.units ?? "—"}</td>
                <td className="apl-opt nowrap apl-upd">{r.is_published ? r.updated : "Draft"}</td>
                <td><Switch id={r.id} field="is_featured" on={r.is_featured} label={`Show ${r.name} on the home page`} /></td>
                <td><Switch id={r.id} field="is_published" on={r.is_published} label={`${r.name} is published on the website`} /></td>
                <td className="end"><Link className="apl-edit" href={`/admin/projects/${r.id}`} aria-label={`Edit ${r.name}`} title="Edit"><Ic.edit /></Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
