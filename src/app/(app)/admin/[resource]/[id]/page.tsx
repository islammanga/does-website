import Link from "next/link";
import { notFound } from "next/navigation";
import { RESOURCES } from "@/lib/admin/resources";
import { deleteRecord, saveChildRows, saveRecord } from "@/lib/admin/actions";
import { InlineRows } from "@/components/admin/InlineRows";
import { serverClient } from "@/lib/supabase/server";
import { RecordForm } from "@/components/admin/RecordForm";
import { Flash } from "@/components/admin/Shell";

export default async function EditPage({ params, searchParams }: {
  params: Promise<{ resource: string; id: string }>; searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { resource, id } = await params;
  const sp = await searchParams;
  const r = RESOURCES[resource];
  if (!r || r.idField) notFound();
  const isNew = id === "new";
  if (isNew && !r.canCreate) notFound();
  const supa = await serverClient();

  let row = null;
  if (!isNew) {
    const { data } = await supa.from(r.table).select("*").eq("id", r.singleton ? 1 : id).maybeSingle();
    if (!data) notFound();
    row = data;
  }
  const self = `/admin/${r.key}/${id}`;
  let leadProject: { id: string; name_en: string; slug: string } | null = null;
  if (r.key === "leads" && row?.project_id) {
    const { data } = await supa.from("projects").select("id, name_en, slug").eq("id", row.project_id).maybeSingle();
    leadProject = data;
  }
  const save = saveRecord.bind(null, r.key, isNew ? null : r.singleton ? "1" : id, isNew ? `/admin/${r.key}` : self);
  const del = deleteRecord.bind(null, r.key, id);

  // Projects also get their partner-only details, units and plans on the same page
  let privateBlock = null;
  if (r.key === "projects" && row) {
    const pr = RESOURCES.project_private;
    const [{ data: priv }, { data: units }, { data: plans }] = await Promise.all([
      supa.from("project_private").select("*").eq("project_id", id).maybeSingle(),
      supa.from("project_units").select("*").eq("project_id", id).order("sort_order"),
      supa.from("project_payment_plans").select("*").eq("project_id", id).order("sort_order"),
    ]);
    const savePriv = saveRecord.bind(null, "project_private", id, self);
    privateBlock = (
      <>
        <h2>Partner-only details <span className="sub" style={{ fontWeight: 400, fontSize: 14 }}>— visible only to signed-in accounts</span></h2>
        <div className="private card" style={{ padding: 0 }}><RecordForm resource={pr} row={priv} action={savePriv} submitLabel="Save partner details" /></div>
        <h2 id="units">Unit types &amp; prices</h2>
        <InlineRows
          rows={units ?? []}
          action={saveChildRows.bind(null, "project_units", id)}
          addLabel="Add unit type" saveLabel="Save unit types"
          cols={[
            { name: "type_en", label: "Unit type (English)", required: true, width: 150 },
            { name: "type_ar", label: "Unit type (Arabic)", dir: "rtl", width: 150 },
            { name: "bedrooms", label: "Bedrooms", width: 90 },
            { name: "size_from", label: "Size from (m²)", type: "number", width: 100 },
            { name: "size_to", label: "Size to (m²)", type: "number", width: 100 },
            { name: "price_from", label: "Starting price (EGP)", type: "number", width: 140 },
          ]}
        />
        <h2 id="plans">Payment plans</h2>
        <InlineRows
          rows={plans ?? []}
          action={saveChildRows.bind(null, "project_payment_plans", id)}
          addLabel="Add payment plan" saveLabel="Save payment plans" highlight="Gold"
          cols={[
            { name: "name_en", label: "Plan name (English)", required: true, width: 150 },
            { name: "name_ar", label: "Plan name (Arabic)", dir: "rtl", width: 150 },
            { name: "down_payment_pct", label: "Down payment (%)", type: "number", width: 90 },
            { name: "years", label: "Years", type: "number", width: 70 },
            { name: "note_en", label: "Note (English)", width: 140 },
            { name: "note_ar", label: "Note (Arabic)", dir: "rtl", width: 140 },
          ]}
        />
        <p className="help">The note shows on the website when “Years” is empty (e.g. “Cash”). “Gold” highlights one plan as the most chosen.</p>
      </>
    );
  }

  return (
    <>
      <div className="top">
        <div>
          {!r.singleton && <p className="sub"><Link href={`/admin/${r.key}`}>← {r.title}</Link></p>}
          <h1>{r.singleton ? r.title : isNew ? `New ${r.singular}` : row?.name_en ?? row?.text_en ?? row?.name ?? row?.type_en ?? `Edit ${r.singular}`}</h1>
        </div>
        {r.key === "projects" && row && (
          <div className="actions" style={{ paddingTop: 0 }}>
            {!row.is_published && <span className="badge no">Not published</span>}
            <Link className="btn light" href={`/en/projects/${row.slug}${row.is_published ? "" : "?preview=1"}`} target="_blank">
              {row.is_published ? "View on website ↗" : "Preview ↗"}
            </Link>
            {!row.is_published && <Link className="btn light" href={`/ar/projects/${row.slug}?preview=1`} target="_blank">Arabic preview ↗</Link>}
          </div>
        )}
      </div>
      {leadProject && (
        <p className="card" style={{ padding: "14px 18px", marginBottom: 16 }}>
          Asked about <b>{leadProject.name_en}</b> · <Link href={`/admin/projects/${leadProject.id}`}>Open project</Link> · <Link href={`/en/projects/${leadProject.slug}`} target="_blank">View on website ↗</Link>
        </p>
      )}
      <Flash sp={sp} />
      <RecordForm resource={r} row={row} action={save} defaults={sp.project ? { project_id: sp.project } : {}} />
      {privateBlock}
      {!isNew && r.canDelete && (
        <>
          <h2>Delete</h2>
          <form action={del} className="card actions">
            <label className="check" style={{ fontWeight: 400 }}><input type="checkbox" name="confirm" value="yes" />Yes, delete this {r.singular} permanently</label>
            <button className="btn danger" type="submit">Delete</button>
          </form>
        </>
      )}
    </>
  );
}
