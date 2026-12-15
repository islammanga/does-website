"use client";
// Unit types / payment plans edited as rows on the project page. Add, remove and reorder
// rows, then click Save. (The rows are still stored in their own tables.)
import { useRef, useState } from "react";
import { SubmitButton } from "./SubmitButton";
import { DirtyGuard, markDirty } from "./DirtyGuard";

export type Col = { name: string; label: string; type?: "text" | "number"; dir?: "rtl" | "ltr"; required?: boolean; width?: number };
type Row = Record<string, any> & { _key: string };

let n = 0;
const newKey = () => `new-${Date.now()}-${n++}`;

export function InlineRows({ cols, rows: initial, action, highlight, addLabel, saveLabel }: {
  cols: Col[]; rows: Record<string, any>[]; action: (f: FormData) => Promise<void>;
  highlight?: string; addLabel: string; saveLabel: string;
}) {
  const [rows, setRows] = useState<Row[]>(initial.map((r) => ({ ...r, _key: r.id })));
  const [deleted, setDeleted] = useState<string[]>([]);
  const box = useRef<HTMLDivElement>(null);
  const hl = initial.find((r) => r.is_highlighted)?.id ?? "";
  const changed = () => setTimeout(() => markDirty(box.current), 0);

  const add = () => { setRows((xs) => [...xs, { _key: newKey() }]); changed(); };
  const remove = (k: number) => {
    const r = rows[k];
    if (r.id) setDeleted((d) => [...d, r.id]);
    setRows((xs) => xs.filter((_, i) => i !== k));
    changed();
  };
  const move = (k: number, to: number) => {
    if (to < 0 || to >= rows.length) return;
    setRows((xs) => { const c = [...xs]; const [it] = c.splice(k, 1); c.splice(to, 0, it); return c; });
    changed();
  };

  return (
    <form action={action} className="card inline-rows">
      <DirtyGuard />
      <div ref={box} className="scroll">
        <table>
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">Order</span></th>
              {cols.map((c) => <th key={c.name} scope="col" style={c.width ? { minWidth: c.width } : undefined}>{c.label}{c.required ? " *" : ""}</th>)}
              {highlight && <th scope="col">{highlight}</th>}
              <th scope="col"><span className="sr-only">Remove</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, k) => (
              <tr key={r._key}>
                <td className="handle-cell">
                  <input type="hidden" name="id" value={r.id ?? ""} />
                  <input type="hidden" name="key" value={r._key} />
                  <button type="button" className="mini" onClick={() => move(k, k - 1)} disabled={k === 0} aria-label={`Move row ${k + 1} up`}>↑</button>
                  <button type="button" className="mini" onClick={() => move(k, k + 1)} disabled={k === rows.length - 1} aria-label={`Move row ${k + 1} down`}>↓</button>
                </td>
                {cols.map((c) => (
                  <td key={c.name}>
                    <input
                      name={c.name}
                      aria-label={`${c.label}, row ${k + 1}`}
                      type={c.type === "number" ? "number" : "text"}
                      step={c.type === "number" ? "any" : undefined}
                      dir={c.type === "number" ? "ltr" : c.dir}
                      defaultValue={r[c.name] ?? ""}
                      required={c.required}
                    />
                  </td>
                ))}
                {highlight && (
                  <td style={{ textAlign: "center" }}>
                    <input type="radio" name="highlight" value={r._key} defaultChecked={!!r.id && r.id === hl} aria-label={`${highlight}, row ${k + 1}`} style={{ width: 20, height: 20 }} />
                  </td>
                )}
                <td><button type="button" className="btn light" onClick={() => remove(k)}>Remove</button></td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={cols.length + 3} className="sub">None yet. Click “{addLabel}”.</td></tr>}
          </tbody>
        </table>
      </div>
      {deleted.map((id) => <input key={id} type="hidden" name="delete" value={id} />)}
      <div className="actions">
        <button type="button" className="btn light" onClick={add}>+ {addLabel}</button>
        <SubmitButton label={saveLabel} />
        {highlight && <button type="button" className="btn light" onClick={(e) => { e.currentTarget.form?.querySelectorAll<HTMLInputElement>('input[name="highlight"]').forEach((x) => (x.checked = false)); changed(); }}>No highlighted plan</button>}
      </div>
    </form>
  );
}
