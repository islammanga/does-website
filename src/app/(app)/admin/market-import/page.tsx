import Link from "next/link";
import { serverClient } from "@/lib/supabase/server";
import { allRows } from "@/lib/supabase/all-rows";
import { MarketImport } from "@/components/admin/MarketImport";
import { MapLookup } from "@/components/admin/MapLookup";

const when = (s: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", dateStyle: "medium", timeStyle: "short" }).format(new Date(s));

export default async function MarketImportPage() {
  const supa = await serverClient();
  const [{ data: existing }, { data: imports }, { count: waiting }, { count: failed }] = await Promise.all([
    allRows((a, b) => supa.from("market_projects").select("key, list_name, destination, updated_at").order("key").range(a, b)),
    supa.from("market_imports").select("*").order("created_at", { ascending: false }).limit(10),
    supa.from("market_projects").select("id", { count: "exact", head: true }).is("latitude", null).is("geo_checked_at", null).like("map_url", "https://%"),
    supa.from("market_projects").select("id", { count: "exact", head: true }).is("latitude", null).not("geo_checked_at", "is", null),
  ]);
  // One row per list and area, with when it was last imported.
  const areas = new Map<string, { list: string; dest: string; n: number; at: string }>();
  for (const e of existing ?? []) {
    const k = `${e.list_name}|${e.destination}`;
    const a = areas.get(k) ?? { list: e.list_name, dest: e.destination, n: 0, at: e.updated_at };
    a.n += 1; if (e.updated_at > a.at) a.at = e.updated_at;
    areas.set(k, a);
  }
  const rows = [...areas.values()].sort((a, b) => a.list.localeCompare(b.list) || a.dest.localeCompare(b.dest));

  return (
    <>
      <div className="top">
        <div>
          <h1>Market data import</h1>
          <p className="sub">
            One Excel upload updates the whole site. Partners see every unit and price in the dashboard.
            Visitors see a teaser on each project page (starting price, down payment, years, one or two sample units)
            and are asked to request the full price list, which brings you leads. You can upload one area at a time,
            e.g. a file with only R7 and R8.{" "}
            <Link href="/dashboard">Partner dashboard ↗</Link> · <Link href="/en/projects">Website projects ↗</Link>
          </p>
        </div>
      </div>

      <MarketImport existing={(existing ?? []).map(({ key, list_name, destination }) => ({ key, list_name, destination }))} />

      {(existing?.length ?? 0) > 0 && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h2 style={{ marginTop: 0 }}>Map locations</h2>
          <MapLookup waiting={waiting ?? 0} failed={failed ?? 0} />
        </div>
      )}

      <div className="card">
        <h2>How the file should look</h2>
        <ul className="help-list">
          <li>Row 1 is the list&rsquo;s title, e.g. <i>Ready To Move - New Cairo</i>. The part after the dash is the area.</li>
          <li>Next comes a header row with at least <b>Project</b> and <b>Unit Type</b>. Other columns it understands: Destination, Developer, Location On Map, Phase, No of Bedrooms, Land/BUA/Garden From–To, Price From, Price To, Price Per Meter, Finishing type, Delivery Date, Payment Plan, Cash Discount, Maintenance, Club and Parking fees, Company Profile, Project Area, Facilities.</li>
          <li>Then one row per unit. A blank (or merged) cell means &ldquo;same as above&rdquo;.</li>
          <li>Re-importing updates the projects in the file and replaces their units. You choose what happens to projects that are not in the file: by default only the areas in the file (e.g. R7 and R8) are cleaned up; other areas and lists aren&rsquo;t touched.</li>
          <li>Each project gets a website page (made the first time it is imported). Projects removed from the files are hidden on the website, not deleted.</li>
          <li>Map links with coordinates (<i>google.com/maps?q=30.02,31.47</i>) put the project on the map. Short links (<i>maps.app.goo.gl/…</i>) are looked up with the <b>Find map locations</b> button after an import.</li>
        </ul>
      </div>

      <div className="card">
        <h2>On the site now, by area</h2>
        {rows.length === 0 ? <p className="sub">Nothing yet. Import a file above.</p> : (
          <div className="scroll"><table>
            <thead><tr><th scope="col">List</th><th scope="col">Area</th><th scope="col">Projects</th><th scope="col">Last updated (Cairo)</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.list + r.dest}><td>{r.list}</td><td>{r.dest || "—"}</td><td>{r.n}</td><td style={{ whiteSpace: "nowrap" }}>{when(r.at)}</td></tr>)}</tbody>
          </table></div>
        )}
        {!!imports?.length && (
          <>
            <h3>Recent imports</h3>
            <div className="scroll"><table>
              <thead><tr><th scope="col">When (Cairo)</th><th scope="col">Files</th><th scope="col">By</th><th scope="col">New</th><th scope="col">Updated</th><th scope="col">Removed</th><th scope="col">Units</th></tr></thead>
              <tbody>{imports.map((i) => (
                <tr key={i.id}><td style={{ whiteSpace: "nowrap" }}>{when(i.created_at)}</td><td>{i.file_name}</td><td>{i.user_email}</td>
                  <td>{i.added}</td><td>{i.updated}</td><td>{i.removed}</td><td>{i.units}</td></tr>
              ))}</tbody>
            </table></div>
          </>
        )}
      </div>
    </>
  );
}
