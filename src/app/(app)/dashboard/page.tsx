import Link from "next/link";
import { serverClient } from "@/lib/supabase/server";
import { formatPrice } from "@/lib/i18n";

// The member "market map": every project with partner-only figures.
// Replace/extend this layout once the dashboard design is ready.
export default async function Dashboard({ searchParams }: { searchParams: Promise<{ area?: string; q?: string }> }) {
  const sp = await searchParams;
  const supa = await serverClient();
  const { data: areas } = await supa.from("areas").select("id, name_en").order("sort_order");
  let q = supa
    .from("projects")
    .select("id, slug, name_en, status, price_from, delivery_year, area:areas(name_en), developer:developers(name_en), private:project_private(units_available, price_per_m2, commission_pct)")
    .eq("is_published", true)
    .order("sort_order");
  if (sp.area) q = q.eq("area_id", sp.area);
  if (sp.q) q = q.ilike("name_en", `%${sp.q.replace(/[%,()]/g, " ")}%`);
  const { data: rows } = await q;
  const one = (x: any) => (Array.isArray(x) ? x[0] : x);

  return (
    <>
      <div className="top"><div><h1>Market map</h1><p className="sub">All projects with partner-only pricing and availability.</p></div></div>
      <form className="card" style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "end", marginBottom: 20 }}>
        <label className="f" style={{ flex: "2 1 220px" }}>Search<input name="q" defaultValue={sp.q} placeholder="Project name" /></label>
        <label className="f" style={{ flex: "1 1 180px" }}>Area
          <select name="area" defaultValue={sp.area ?? ""}><option value="">All areas</option>{(areas ?? []).map((a) => <option key={a.id} value={a.id}>{a.name_en}</option>)}</select>
        </label>
        <button className="btn" type="submit">Filter</button>
      </form>
      <div className="scroll">
        <table>
          <thead><tr>
            <th scope="col">Project</th><th scope="col">Area</th><th scope="col">Developer</th><th scope="col">Status</th>
            <th scope="col">From</th><th scope="col">Price / m²</th><th scope="col">Units left</th><th scope="col">Commission</th><th scope="col">Delivery</th>
          </tr></thead>
          <tbody>
            {(rows ?? []).map((r: any) => {
              const pv = one(r.private) ?? {};
              return (
                <tr key={r.id}>
                  <td><Link href={`/dashboard/projects/${r.slug}`} style={{ fontWeight: 600 }}>{r.name_en}</Link></td>
                  <td>{one(r.area)?.name_en ?? "—"}</td>
                  <td>{one(r.developer)?.name_en ?? "—"}</td>
                  <td><span className={`badge ${r.status}`}>{r.status.replace(/_/g, " ")}</span></td>
                  <td style={{ whiteSpace: "nowrap" }}>{formatPrice(r.price_from, "en")}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{pv.price_per_m2 != null ? formatPrice(pv.price_per_m2, "en") : "—"}</td>
                  <td>{pv.units_available ?? "—"}</td>
                  <td>{pv.commission_pct != null ? `${pv.commission_pct}%` : "—"}</td>
                  <td>{r.delivery_year ?? "—"}</td>
                </tr>
              );
            })}
            {!rows?.length && <tr><td colSpan={9} className="sub">No projects yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
