import Link from "next/link";
import { notFound } from "next/navigation";
import { RESOURCES } from "@/lib/admin/resources";
import { deleteRecord, saveRecord } from "@/lib/admin/actions";
import { serverClient } from "@/lib/supabase/server";
import { RecordForm } from "@/components/admin/RecordForm";
import { Flash } from "@/components/admin/Shell";
import { Ic } from "@/components/admin/PortalIcons";

export default async function EditPage({ params, searchParams }: {
  params: Promise<{ resource: string; id: string }>; searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { resource, id } = await params;
  const sp = await searchParams;
  const r = RESOURCES[resource];
  if (!r || r.idField || r.key === "projects") notFound();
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

  return (
    <>
      {!r.singleton && <Link className="back" href={`/admin/${r.key}`}><Ic.back /> {r.title}</Link>}
      <header className="fd-head">
        <div>
          <p className="kick">{isNew ? `New ${r.singular}` : `Editing ${r.singular}`}</p>
          <h1>{r.singleton ? r.title : isNew ? `New ${r.singular}` : row?.name_en ?? row?.text_en ?? row?.name ?? row?.type_en ?? `Edit ${r.singular}`}</h1>
        </div>
      </header>
      {leadProject && (
        <p className="card" style={{ padding: "14px 18px", marginBottom: 16 }}>
          Asked about <b>{leadProject.name_en}</b> · <Link href={`/admin/projects/${leadProject.id}`}>Open project</Link> · <Link href={`/en/projects/${leadProject.slug}`} target="_blank">View on website ↗</Link>
        </p>
      )}
      <Flash sp={sp} />
      <RecordForm resource={r} row={row} action={save} defaults={sp.project ? { project_id: sp.project } : {}} />
      {!isNew && r.canDelete && (
        <details className="ed-del gen-del">
          <summary>Delete this {r.singular}…</summary>
          <form action={del}>
            <label className="check"><input type="checkbox" name="confirm" value="yes" required />Yes, delete this {r.singular} permanently</label>
            <button className="btn danger sm" type="submit"><Ic.trash /> Delete</button>
          </form>
        </details>
      )}
    </>
  );
}
