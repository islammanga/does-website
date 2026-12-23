import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { allRows } from "@/lib/supabase/all-rows";
import { MarketImport } from "@/components/admin/MarketImport";
import { MapLookup } from "@/components/admin/MapLookup";
import { UndoImport } from "@/components/admin/UndoImport";

const when = (s: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", dateStyle: "medium", timeStyle: "short" }).format(new Date(s));

export default async function MarketImportPage() {
  await requireAdmin();
  const supa = await serverClient();
  const [{ data: existing }, { data: imports }, { count: waiting }, { count: failed }, { data: backups }] = await Promise.all([
    allRows((a, b) => supa.from("market_projects").select("key, list_name, destination, updated_at").order("key").range(a, b)),
    supa.from("market_imports").select("*").order("created_at", { ascending: false }).limit(10),
    supa.from("market_projects").select("id", { count: "exact", head: true }).is("latitude", null).is("geo_checked_at", null).like("map_url", "https://%"),
    supa.from("market_projects").select("id", { count: "exact", head: true }).is("latitude", null).not("geo_checked_at", "is", null),
    supa.from("market_import_backups").select("import_id"),
  ]);
  // Undo: only the latest import, within 24 hours, while its copy is kept.
  const DAY = 24 * 60 * 60 * 1000;
  const latest = imports?.[0];
  const canUndo = !!latest && !latest.undone_at && (backups ?? []).some((b) => b.import_id === latest.id)
    && Date.now() - new Date(latest.created_at).getTime() < DAY;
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
      <header className="fd-head">
        <div>
          <p className="kick">Admin · Price import</p>
          <h1>New prices, <em>checked before they go live.</em></h1>
          <p className="help mi-lead">
            One Excel upload updates the partner portal and the project pages. Partners see every unit and price; visitors see the starting
            price, down payment and years, and ask for the full price list. You can upload one area at a time, e.g. a file with only R7 and R8.
          </p>
        </div>
        <div className="actions" style={{ paddingTop: 0 }}>
          <Link className="btn light" href="/dashboard">Partner view</Link>
        </div>
      </header>

      <MarketImport existing={(existing ?? []).map(({ key, list_name, destination }) => ({ key, list_name, destination }))} />

      {(existing?.length ?? 0) > 0 && (
        <section className="card ed-card mi-sec">
          <h2>Map locations</h2>
          <MapLookup waiting={waiting ?? 0} failed={failed ?? 0} />
        </section>
      )}

      <section className="apl-card mi-sec" aria-labelledby="mi-now">
        <div className="ov-head"><h2 id="mi-now">On the site now, by area</h2></div>
        {rows.length === 0 ? <p className="ov-empty">Nothing yet. Upload a file above.</p> : (
          <div className="scroll" tabIndex={0} role="region" aria-label="Table of areas on the site now"><table className="apl-table">
            <thead><tr><th scope="col">List</th><th scope="col">Area</th><th scope="col">Projects</th><th scope="col">Last updated (Cairo)</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.list + r.dest}><td>{r.list}</td><td>{r.dest || "—"}</td><td>{r.n}</td><td className="nowrap">{when(r.at)}</td></tr>)}</tbody>
          </table></div>
        )}
      </section>

      {!!imports?.length && (
        <section className="apl-card mi-sec" aria-labelledby="mi-recent">
          <div className="ov-head"><h2 id="mi-recent">Recent imports</h2></div>
          <div className="scroll" tabIndex={0} role="region" aria-label="Table of recent imports"><table className="apl-table">
            <thead><tr><th scope="col">When (Cairo)</th><th scope="col">Files</th><th scope="col">By</th><th scope="col">New</th><th scope="col">Updated</th><th scope="col">Removed</th><th scope="col">Units</th><th scope="col">Price changes</th><th scope="col">Sold out</th><th scope="col"><span className="sr-only">Undo</span></th></tr></thead>
            <tbody>{imports.map((i) => (
              <tr key={i.id}><td className="nowrap">{when(i.created_at)}</td><td>{i.file_name}</td><td>{i.user_email}</td>
                <td>{i.added}</td><td>{i.updated}</td><td>{i.removed}</td><td>{i.units}</td><td>{i.price_changes ?? 0}</td><td>{i.sold ?? 0}</td>
                <td>{i.undone_at ? <span className="apl-flag" title={`Undone ${when(i.undone_at)}${i.undone_by ? ` by ${i.undone_by}` : ""}`}>Undone</span>
                  : canUndo && i.id === latest!.id ? <UndoImport id={i.id} until={when(new Date(new Date(i.created_at).getTime() + DAY).toISOString())} /> : null}</td></tr>
            ))}</tbody>
          </table></div>
        </section>
      )}

      <details className="card ed-card mi-sec mi-how">
        <summary><h2>How the file should look</h2></summary>
        <ul className="help-list">
          <li>Row 1 is the list&rsquo;s title, e.g. <i>Ready To Move - New Cairo</i>. The part after the dash is the area.</li>
          <li>Next comes a header row with at least <b>Project</b> and <b>Unit Type</b>. Other columns it understands: Destination, Developer, Location On Map, Phase, No of Bedrooms, Land/BUA/Garden From–To, Price From, Price To, Price Per Meter, Finishing type, Delivery Date, Payment Plan, Cash Discount, Maintenance, Club and Parking fees, Company Profile, Project Area, Facilities.</li>
          <li>Then one row per unit. A blank (or merged) cell means &ldquo;same as above&rdquo;.</li>
          <li>Re-importing updates the projects in the file and replaces their units. Price moves and units no longer in the sheet (sold out) are kept, and partners see them on the project page for 60 days. You choose what happens to projects that are not in the file: by default only the areas in the file (e.g. R7 and R8) are cleaned up; other areas and lists aren&rsquo;t touched.</li>
          <li>Each project gets a website page (made the first time it is imported). Projects removed from the files are hidden on the website, not deleted.</li>
          <li>Imported the wrong file? <b>Undo this import</b> under Recent imports puts everything back as it was, for 24 hours and for the latest import only.</li>
          <li>Map links with coordinates (<i>google.com/maps?q=30.02,31.47</i>) put the project on the map. Short links (<i>maps.app.goo.gl/…</i>) are looked up with the <b>Find map locations</b> button after an import.</li>
        </ul>
      </details>
    </>
  );
}
