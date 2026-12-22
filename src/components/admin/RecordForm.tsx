import { mediaUrl } from "@/lib/data";
import type { Field, Resource } from "@/lib/admin/resources";
import { serverClient } from "@/lib/supabase/server";
import { SubmitButton } from "./SubmitButton";
import { DirtyGuard } from "./DirtyGuard";
import { ImageInput } from "./ImageInput";
import { GalleryEditor } from "./GalleryEditor";

type Row = Record<string, any>;
export type RefOptions = Record<string, { id: string; label: string }[]>;

export async function refOptions(fields: Field[]): Promise<RefOptions> {
  const supa = await serverClient();
  const out: RefOptions = {};
  for (const f of fields.filter((x) => x.type === "ref" && x.ref)) {
    const { data } = await supa.from(f.ref!.table).select(`id, ${f.ref!.label}`).order(f.ref!.label);
    out[f.name] = (data ?? []).map((r: Row) => ({ id: r.id, label: r[f.ref!.label] }));
  }
  return out;
}

/** The input for one field, as the generic form and the project editor both show it. */
export function FieldInput({ f, v, row, refs, form, label = f.label }: {
  f: Field; v: any; row: Row | null; refs: RefOptions; form?: string; label?: React.ReactNode;
}) {
  const cls = f.half ? "half" : undefined;
  switch (f.type) {
    case "readonly":
      return <label className={`f ${cls ?? ""}`}>{label}<div className="ro">{v || "—"}</div></label>;
    case "textarea":
      return <label className="f">{label}<textarea name={f.name} form={form} defaultValue={v ?? ""} dir={f.dir} required={f.required} /></label>;
    case "number":
      return <label className={`f ${cls ?? ""}`}>{label}<input name={f.name} form={form} type="number" step="any" defaultValue={v ?? ""} required={f.required} dir="ltr" /></label>;
    case "boolean":
      return <label className="check"><input type="checkbox" name={f.name} form={form} defaultChecked={row ? !!v : f.name.startsWith("is_published") || f.name === "is_active" || f.name.startsWith("show_")} />{label}</label>;
    case "select":
      return <label className={`f ${cls ?? ""}`}>{label}<select name={f.name} form={form} defaultValue={v ?? f.options?.[0]?.value}>{f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>;
    case "ref":
      return (
        <label className={`f ${cls ?? ""}`}>{label}
          <select name={f.name} form={form} defaultValue={v ?? ""} required={f.required}>
            <option value="">— choose —</option>
            {(refs[f.name] ?? []).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </label>
      );
    case "image":
    case "file":
      return (
        <div className={cls}>
          <label className="f">{label}{f.type === "image" ? <ImageInput name={f.name} /> : <input type="file" name={f.name} />}</label>
          {v ? (
            <div style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 8 }}>
              {f.type === "image" ? <img src={mediaUrl(v)} alt="" style={{ width: 120, height: 80, objectFit: "cover", border: "1px solid var(--line)" }} /> : <a href={mediaUrl(v)} target="_blank" rel="noreferrer">Current file ↗</a>}
              <label className="check" style={{ fontWeight: 400 }}><input type="checkbox" name={`${f.name}__remove`} />Remove</label>
            </div>
          ) : null}
        </div>
      );
    case "images": {
      const list: string[] = Array.isArray(v) ? v : [];
      const cover = f.cover && row ? (row[f.cover] as string | null) : null;
      return (
        <div>
          <label className="f">{label}<small>Choose several photos at once. They are added at the end.</small><ImageInput name={f.name} multiple /></label>
          <GalleryEditor name={f.name} items={list.map((p) => ({ path: p, url: mediaUrl(p) }))} coverPath={cover} coverUrl={cover ? mediaUrl(cover) : ""} />
        </div>
      );
    }
    case "private-files": {
      const list: { name: string; path: string }[] = Array.isArray(v) ? v : [];
      return (
        <div>
          <label className="f">{label}<small>{f.help}</small><input type="file" name={f.name} multiple /></label>
          {list.map((d) => (
            <label key={d.path} className="check" style={{ fontWeight: 400, marginTop: 6 }}>
              <input type="checkbox" name={`${f.name}__keep`} value={JSON.stringify(d)} defaultChecked />{d.name}
            </label>
          ))}
        </div>
      );
    }
    default:
      return <label className={`f ${cls ?? ""}`}>{label}<input name={f.name} form={form} defaultValue={v ?? ""} dir={f.dir} required={f.required} /></label>;
  }
}

/** One field with its help line, laid out for a `form.fields` grid. */
export function FieldBlock({ f, v, row, refs, form, label }: Parameters<typeof FieldInput>[0]) {
  const help = f.help && f.type !== "private-files" ? <span className="help">{f.help}</span> : null;
  const half = f.half && !["boolean", "textarea", "images"].includes(f.type);
  return (
    <div className={half ? "half" : undefined} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      <FieldInput f={f} v={v} row={row} refs={refs} form={form} label={label} />{help}
    </div>
  );
}

export async function RecordForm({ resource, row, action, submitLabel = "Save", defaults = {} }: {
  resource: Resource; row: Row | null; action: (form: FormData) => Promise<void>; submitLabel?: string; defaults?: Row;
}) {
  const refs = await refOptions(resource.fields);
  const val = (f: Field) => (row ? row[f.name] : defaults[f.name]);
  return (
    <form action={action} className="fields card">
      <DirtyGuard />
      {resource.fields.map((f) => (
        <FieldGroup key={f.name} head={f.group}>
          <FieldBlock f={f} v={val(f)} row={row} refs={refs} />
        </FieldGroup>
      ))}
      <div className="actions"><SubmitButton label={submitLabel} /></div>
    </form>
  );
}

function FieldGroup({ head, children }: { head?: string; children: React.ReactNode }) {
  return <>{head ? <h3 className="group">{head}</h3> : null}{children}</>;
}
