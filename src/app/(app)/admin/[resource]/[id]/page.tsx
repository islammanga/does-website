import Link from "next/link";
import { notFound } from "next/navigation";
import { RESOURCES } from "@/lib/admin/resources";
import { deleteRecord, saveRecord } from "@/lib/admin/actions";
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
  const save = saveRecord.bind(null, r.key, isNew ? null : r.singleton ? "1" : id, isNew ? `/admin/${r.key}` : self);
  const del = deleteRecord.bind(null, r.key, id);

  // Projects also get their partner-only details, units and plans on the same page
  let privateBlock = null;
  if (r.key === "projects" && row) {
    const pr = RESOURCES.project_private;
    const { data: priv } = await supa.from("project_private").select("*").eq("project_id", id).maybeSingle();
    const savePriv = saveRecord.bind(null, "project_private", id, self);
    privateBlock = (
      <>
        <h2>Partner-only details <span className="sub" style={{ fontWeight: 400, fontSize: 14 }}>— visible only to signed-in accounts</span></h2>
        <div className="private card" style={{ padding: 0 }}><RecordForm resource={pr} row={priv} action={savePriv} submitLabel="Save partner details" /></div>
        <h2>Unit types &amp; payment plans</h2>
        <div className="actions">
          <Link className="btn light" href={`/admin/project_units?project=${id}`}>Unit types &amp; prices</Link>
          <Link className="btn light" href={`/admin/project_payment_plans?project=${id}`}>Payment plans</Link>
          <Link className="btn light" href={`/en/projects/${row.slug}`} target="_blank">View on website ↗</Link>
        </div>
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
      </div>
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
