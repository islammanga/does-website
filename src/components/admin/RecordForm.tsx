import { mediaUrl } from "@/lib/data";
import type { Field, Resource } from "@/lib/admin/resources";
import { serverClient } from "@/lib/supabase/server";

type Row = Record<string, any>;

async function refOptions(fields: Field[]) {
  const supa = await serverClient();
  const out: Record<string, { id: string; label: string }[]> = {};
  for (const f of fields.filter((x) => x.type === "ref" && x.ref)) {
    const { data } = await supa.from(f.ref!.table).select(`id, ${f.ref!.label}`).order(f.ref!.label);
    out[f.name] = (data ?? []).map((r: Row) => ({ id: r.id, label: r[f.ref!.label] }));
  }
  return out;
}

export async function RecordForm({ resource, row, action, submitLabel = "Save", defaults = {} }: {
  resource: Resource; row: Row | null; action: (form: FormData) => Promise<void>; submitLabel?: string; defaults?: Row;
}) {
  const refs = await refOptions(resource.fields);
  const val = (f: Field) => (row ? row[f.name] : defaults[f.name]);
  return (
    <form action={action} className="fields card">
      {resource.fields.map((f) => {
        const v = val(f);
        const cls = f.half ? "half" : undefined;
        const head = f.group ? <h3 className="group" key={`${f.name}-g`}>{f.group}</h3> : null;
        let input: React.ReactNode;
        switch (f.type) {
          case "readonly":
            input = <label className={`f ${cls ?? ""}`}>{f.label}<div className="ro">{v || "—"}</div></label>; break;
          case "textarea":
            input = <label className="f">{f.label}<textarea name={f.name} defaultValue={v ?? ""} dir={f.dir} required={f.required} /></label>; break;
          case "number":
            input = <label className={`f ${cls ?? ""}`}>{f.label}<input name={f.name} type="number" step="any" defaultValue={v ?? ""} required={f.required} dir="ltr" /></label>; break;
          case "boolean":
            input = <label className="check"><input type="checkbox" name={f.name} defaultChecked={row ? !!v : f.name.startsWith("is_published") || f.name === "is_active" || f.name.startsWith("show_")} />{f.label}</label>; break;
          case "select":
            input = <label className={`f ${cls ?? ""}`}>{f.label}<select name={f.name} defaultValue={v ?? f.options?.[0]?.value}>{f.options!.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>; break;
          case "ref":
            input = (
              <label className={`f ${cls ?? ""}`}>{f.label}
                <select name={f.name} defaultValue={v ?? ""} required={f.required}>
                  <option value="">— choose —</option>
                  {refs[f.name].map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                </select>
              </label>
            ); break;
          case "image":
          case "file":
            input = (
              <div className={cls}>
                <label className="f">{f.label}<input type="file" name={f.name} accept={f.type === "image" ? "image/*" : undefined} /></label>
                {v ? (
                  <div style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 8 }}>
                    {f.type === "image" ? <img src={mediaUrl(v)} alt="" style={{ width: 120, height: 80, objectFit: "cover", border: "1px solid var(--line)" }} /> : <a href={mediaUrl(v)} target="_blank" rel="noreferrer">Current file ↗</a>}
                    <label className="check" style={{ fontWeight: 400 }}><input type="checkbox" name={`${f.name}__remove`} />Remove</label>
                  </div>
                ) : null}
              </div>
            ); break;
          case "images": {
            const list: string[] = Array.isArray(v) ? v : [];
            input = (
              <div>
                <label className="f">{f.label}<small>Choose several photos at once. Untick a photo to remove it.</small><input type="file" name={f.name} accept="image/*" multiple /></label>
                {list.length > 0 && (
                  <div className="thumbs" style={{ marginTop: 10 }}>
                    {list.map((p) => <label key={p}><img src={mediaUrl(p)} alt="" /><span><input type="checkbox" name={`${f.name}__keep`} value={p} defaultChecked style={{ width: "auto" }} /> Keep</span></label>)}
                  </div>
                )}
              </div>
            ); break;
          }
          case "private-files": {
            const list: { name: string; path: string }[] = Array.isArray(v) ? v : [];
            input = (
              <div>
                <label className="f">{f.label}<small>{f.help}</small><input type="file" name={f.name} multiple /></label>
                {list.map((d) => (
                  <label key={d.path} className="check" style={{ fontWeight: 400, marginTop: 6 }}>
                    <input type="checkbox" name={`${f.name}__keep`} value={JSON.stringify(d)} defaultChecked />{d.name}
                  </label>
                ))}
              </div>
            ); break;
          }
          default:
            input = <label className={`f ${cls ?? ""}`}>{f.label}<input name={f.name} defaultValue={v ?? ""} dir={f.dir} required={f.required} /></label>;
        }
        const help = f.help && !["private-files"].includes(f.type) ? <span className="help">{f.help}</span> : null;
        return (
          <FieldWrap key={f.name} head={head} half={f.half && !["boolean", "textarea", "images"].includes(f.type)}>
            {input}{help}
          </FieldWrap>
        );
      })}
      <div className="actions"><button className="btn gold" type="submit">{submitLabel}</button></div>
    </form>
  );
}

function FieldWrap({ head, half, children }: { head: React.ReactNode; half?: boolean; children: React.ReactNode }) {
  return (
    <>
      {head}
      <div className={half ? "half" : undefined} style={{ display: "flex", flexDirection: "column", gap: 4 }}>{children}</div>
    </>
  );
}
