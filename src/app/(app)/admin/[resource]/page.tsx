import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { RESOURCES } from "@/lib/admin/resources";
import { serverClient } from "@/lib/supabase/server";
import { Flash } from "@/components/admin/Shell";

export default async function ListPage({ params, searchParams }: {
  params: Promise<{ resource: string }>; searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { resource } = await params;
  const sp = await searchParams;
  const r = RESOURCES[resource];
  if (!r) notFound();
  if (r.singleton) redirect(`/admin/${r.key}/1`);
  if (r.idField) redirect("/admin/projects");

  const supa = await serverClient();
  let q = supa.from(r.table).select("*").order(r.order.column, { ascending: r.order.ascending ?? true }).limit(500);
  if (r.filterBy && sp.project) q = q.eq(r.filterBy.field, sp.project);
  const { data: rows } = await q;

  // names for linked records (area, project…)
  const refCols = r.list.filter((c) => c.type === "ref");
  const names: Record<string, Record<string, string>> = {};
  for (const c of refCols) {
    const f = r.fields.find((x) => x.name === c.name);
    const ids = [...new Set((rows ?? []).map((x) => x[c.name]).filter(Boolean))];
    const table = f?.ref?.table ?? "projects";
    const label = f?.ref?.label ?? "name_en";
    const { data } = ids.length ? await supa.from(table).select(`id, ${label}`).in("id", ids) : { data: [] };
    names[c.name] = Object.fromEntries((data ?? []).map((x: any) => [x.id, x[label]]));
  }
  let projectName = "";
  if (r.filterBy && sp.project) {
    const { data } = await supa.from("projects").select("name_en").eq("id", sp.project).maybeSingle();
    projectName = data?.name_en ?? "";
  }

  return (
    <>
      <div className="top">
        <div>
          <h1>{r.title}</h1>
          <p className="sub">{projectName ? <>For <b>{projectName}</b> · <Link href={`/admin/${r.key}`}>show all</Link></> : `${rows?.length ?? 0} in total`}</p>
        </div>
        {r.canCreate && <Link className="btn gold" href={`/admin/${r.key}/new${sp.project ? `?project=${sp.project}` : ""}`}>+ Add {r.singular}</Link>}
      </div>
      <Flash sp={sp} />
      <div className="scroll">
        <table>
          <thead><tr>{r.list.map((c) => <th key={c.name} scope="col">{c.label}</th>)}<th scope="col"><span className="sr-only">Edit</span></th></tr></thead>
          <tbody>
            {(rows ?? []).map((row) => (
              <tr key={row.id}>
                {r.list.map((c) => {
                  const v = row[c.name];
                  let out: React.ReactNode = v ?? "—";
                  if (c.type === "boolean") out = <span className={`badge ${v ? "yes" : "no"}`}>{v ? "Yes" : "No"}</span>;
                  if (c.type === "badge") out = <span className={`badge ${v}`}>{String(v).replace(/_/g, " ")}</span>;
                  if (c.type === "ref") out = names[c.name]?.[v] ?? "—";
                  if (c.type === "date") out = new Date(v).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
                  return <td key={c.name}>{out}</td>;
                })}
                <td style={{ textAlign: "end" }}><Link href={`/admin/${r.key}/${row.id}`}>{r.key === "leads" ? "Open" : "Edit"} →</Link></td>
              </tr>
            ))}
            {!rows?.length && <tr><td colSpan={r.list.length + 1} className="sub">Nothing here yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
