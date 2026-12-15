import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { RESOURCES } from "@/lib/admin/resources";
import { reorderRecords } from "@/lib/admin/actions";
import { serverClient } from "@/lib/supabase/server";
import { Flash } from "@/components/admin/Shell";
import { SortableTable } from "@/components/admin/SortableTable";
import { AutoSubmit } from "@/components/admin/AutoSubmit";

const clean = (s: string) => s.replace(/[%,()*\\]/g, " ").trim();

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
  let q = supa.from(r.table).select("*", { count: "exact" }).order(r.order.column, { ascending: r.order.ascending ?? true }).limit(500);
  if (r.filterBy && sp.project) q = q.eq(r.filterBy.field, sp.project);
  const term = clean(sp.q ?? "");
  if (term && r.search?.length) q = q.or(r.search.map((c) => `${c}.ilike.%${term}%`).join(","));
  const active: string[] = [];
  for (const f of r.filters ?? []) {
    const v = sp[f.name];
    if (!v) continue;
    if (f.options) { if (f.options.some((o) => o.value === v)) { q = q.eq(f.name, v); active.push(f.name); } }
    else if (v === "yes" || v === "no") { q = q.eq(f.name, v === "yes"); active.push(f.name); }
  }
  const { data: rows, count } = await q;
  const filtered = !!term || active.length > 0;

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

  const tableRows = (rows ?? []).map((row) => ({
    id: row.id as string,
    href: `/admin/${r.key}/${row.id}`,
    label: String(row.name_en ?? row.text_en ?? row.name ?? "row"),
    cells: r.list.map((c) => {
      const v = row[c.name];
      if (c.type === "boolean") return <span className={`badge ${v ? "yes" : "no"}`}>{v ? "Yes" : "No"}</span>;
      if (c.type === "badge") return <span className={`badge ${v}`}>{String(v).replace(/_/g, " ")}</span>;
      if (c.type === "ref") {
        const n = names[c.name]?.[v];
        return n && c.name === "project_id" && r.key === "leads" ? <Link href={`/admin/projects/${v}`}>{n}</Link> : n ?? "—";
      }
      if (c.type === "date") return new Date(v).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" });
      return v ?? "—";
    }),
  }));
  const canReorder = !!r.sortable && !filtered && r.order.column === "sort_order";

  return (
    <>
      <div className="top">
        <div>
          <h1>{r.title}</h1>
          <p className="sub">
            {projectName ? <>For <b>{projectName}</b> · <Link href={`/admin/${r.key}`}>show all</Link></>
              : filtered ? <>{count ?? 0} found · <Link href={`/admin/${r.key}`}>clear search</Link></>
              : `${count ?? 0} in total`}
          </p>
        </div>
        <div className="actions" style={{ paddingTop: 0 }}>
          {r.key === "leads" && <Link className="btn light" href="#export">Export to CSV</Link>}
          {r.canCreate && <Link className="btn gold" href={`/admin/${r.key}/new${sp.project ? `?project=${sp.project}` : ""}`}>+ Add {r.singular}</Link>}
        </div>
      </div>
      <Flash sp={sp} />

      {(r.search || r.filters) && (
        <form key={JSON.stringify(sp)} className="list-tools" role="search" action={`/admin/${r.key}`}>
          <AutoSubmit />
          {sp.project && <input type="hidden" name="project" value={sp.project} />}
          {r.search && (
            <label className="f grow">Search
              <input type="search" name="q" defaultValue={sp.q ?? ""} placeholder={r.key === "leads" ? "Name, phone or email" : "Name"} />
            </label>
          )}
          {r.filters?.map((f) => (
            <label key={f.name} className="f">{f.label}
              <select name={f.name} defaultValue={sp[f.name] ?? ""}>
                <option value="">Any</option>
                {(f.options ?? [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
          ))}
          <button className="btn light" type="submit">Search</button>
        </form>
      )}
      {r.sortable && (
        <p className="help" style={{ margin: "0 0 10px" }}>
          {canReorder ? "Drag rows (or use ↑ ↓) to change the order on the website, then click Save order." : "Clear the search and filters to change the order."}
        </p>
      )}

      <SortableTable
        key={JSON.stringify(sp)}
        headers={r.list.map((c) => c.label)}
        rows={tableRows}
        linkText={r.key === "leads" ? "Open" : "Edit"}
        emptyText={filtered ? "Nothing matches." : "Nothing here yet."}
        reorder={canReorder ? reorderRecords.bind(null, r.key) : undefined}
      />

      {r.key === "leads" && <LeadsExport />}
    </>
  );
}

function LeadsExport() {
  const today = new Date().toISOString().slice(0, 10);
  const monthAgo = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  return (
    <>
      <h2 id="export">Export leads</h2>
      <form className="card list-tools" action="/admin/leads-export" method="get">
        <label className="f">From<input type="date" name="from" defaultValue={monthAgo} max={today} /></label>
        <label className="f">To<input type="date" name="to" defaultValue={today} max={today} /></label>
        <label className="f">Status
          <select name="status" defaultValue="">
            <option value="">Any</option><option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option>
          </select>
        </label>
        <button className="btn" type="submit">Download CSV</button>
      </form>
      <p className="help">Opens in Excel or Google Sheets. Dates are in Cairo time.</p>
    </>
  );
}
