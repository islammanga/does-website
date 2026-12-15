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
    allRows((a, b) => supa.from("market_projects").select("key, list_name").order("key").range(a, b)),
    supa.from("market_imports").select("*").order("created_at", { ascending: false }).limit(10),
    supa.from("market_projects").select("id", { count: "exact", head: true }).is("latitude", null).is("geo_checked_at", null).like("map_url", "https://%"),
    supa.from("market_projects").select("id", { count: "exact", head: true }).is("latitude", null).not("geo_checked_at", "is", null),
  ]);
  const lists = new Map<string, number>();
  for (const e of existing ?? []) lists.set(e.list_name, (lists.get(e.list_name) ?? 0) + 1);

  return (
    <>
      <div className="top">
        <div>
          <h1>Market data import</h1>
          <p className="sub">
            The partner dashboard&rsquo;s project and price list comes from Excel files. Partners only; visitors never see it.{" "}
            <Link href="/dashboard">Open the partner dashboard ↗</Link>
          </p>
        </div>
      </div>

      <MarketImport existing={existing ?? []} />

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
          <li>Re-importing a list updates its projects, replaces their units, and (if you tick the box) removes projects that are no longer in it. Other lists aren&rsquo;t touched.</li>
          <li>Map links with coordinates (<i>google.com/maps?q=30.02,31.47</i>) put the project on the map. Short links (<i>maps.app.goo.gl/…</i>) are looked up with the <b>Find map locations</b> button after an import.</li>
        </ul>
      </div>

      <div className="card">
        <h2>In the dashboard now</h2>
        {lists.size === 0 ? <p className="sub">Nothing yet. Import a file above.</p> : (
          <div className="scroll"><table>
            <thead><tr><th scope="col">List</th><th scope="col">Projects</th></tr></thead>
            <tbody>{[...lists].sort().map(([n, c]) => <tr key={n}><td>{n}</td><td>{c}</td></tr>)}</tbody>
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
