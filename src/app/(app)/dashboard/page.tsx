import Link from "next/link";
import { redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import { allRows } from "@/lib/supabase/all-rows";
import { AutoSubmit } from "@/components/admin/AutoSubmit";
import { MapView } from "@/components/site/MapView";
import type { Pin } from "@/components/site/MapView";
import { mediaUrl } from "@/lib/data";
import { mapboxToken } from "@/lib/env";
import { parseCorners, type MapPlan } from "@/lib/geo/plan";
import { CATEGORY_LABEL, CATEGORIES } from "@/lib/market/normalize";
import { activeFilters, filterArgs, filterQuery, FINISHING, PRICE_STEPS, sortArg, SORTS, type MarketFilters } from "@/lib/market/filters";
import { area, beds, range, short } from "@/lib/market/format";
import { StarButton } from "@/components/admin/StarButton";
import { CompareBar, CompareToggle } from "@/components/admin/Compare";
import { Flash } from "@/components/admin/Shell";

const PER_PAGE = 50;
const STATUS: Record<string, string> = { ready: "Ready to move", under_construction: "Under construction" };

// The partner "market map": every project and unit price from the imported
// Excel lists (Admin → Market data import). Members only (see layout).
export default async function Dashboard({ searchParams }: { searchParams: Promise<MarketFilters & { saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const supa = await serverClient();
  const view = sp.view === "map" ? "map" : "list";
  const page = Math.max(1, Math.min(200, Number(sp.page) || 1));
  const args = filterArgs(sp);

  const shortlist = sp.fav === "1";
  const [{ data: places }, { data: rows, error }, { data: last }, { data: favs }] = await Promise.all([
    allRows<{ list_name: string; region: string; destination: string }>((a, b) => supa.from("market_projects").select("list_name, region, destination").order("id").range(a, b)),
    supa.rpc("market_search", {
      ...args,
      p_sort: sortArg(sp),
      p_limit: view === "map" ? 1000 : PER_PAGE,
      p_offset: view === "map" ? 0 : (page - 1) * PER_PAGE,
    }),
    supa.from("market_projects").select("updated_at").order("updated_at", { ascending: false }).limit(1),
    supa.from("favorites").select("market_project_id").limit(2000),
  ]);
  const starred = new Set((favs ?? []).map((f) => f.market_project_id as string));

  const list = (rows ?? []) as any[];
  // A page past the end (e.g. an old bookmark after the data shrank): back to page 1, same filters.
  if (!error && !list.length && page > 1) redirect(`/dashboard${filterQuery(sp, { view: view === "map" ? "map" : undefined })}`);
  const total = Number(list[0]?.total ?? 0);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const regions = [...new Set((places ?? []).map((p) => p.region))].filter(Boolean).sort();
  const dests = [...new Set((places ?? []).filter((p) => !sp.region || p.region === sp.region).map((p) => p.destination))]
    .filter((d) => d && d !== sp.region).sort();
  const lists = [...new Set((places ?? []).map((p) => p.list_name))].sort();
  const n = activeFilters(sp);
  const updated = last?.[0]?.updated_at
    ? new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", dateStyle: "medium" }).format(new Date(last[0].updated_at)) : null;

  const pins: Pin[] = view === "map"
    ? list.filter((r) => r.latitude != null).map((r) => ({
      id: r.id, lat: Number(r.latitude), lng: Number(r.longitude), name: r.name,
      href: `/dashboard/market/${r.id}${filterQuery(sp, { view: "map" })}`,
      meta: [r.developer, r.destination || r.region].filter(Boolean).join(" · "),
      price: range(r.price_min, r.price_max), img: "", status: STATUS[r.status] ?? "",
    }))
    : [];

  // Master plans of the matching projects (linked to the market project, or to its website project).
  let plans: MapPlan[] = [];
  if (view === "map" && pins.length) {
    const { data: mp } = await supa.from("master_plans").select("id,name,image_path,corners,opacity,project_id,market_project_id").eq("is_published", true).limit(1000);
    const shown = new Set(pins.map((p) => p.id));
    const bySite = new Map(list.filter((r) => r.project_id).map((r) => [r.project_id as string, r.id as string]));
    plans = (mp ?? []).flatMap((r) => {
      const pinId = r.market_project_id && shown.has(r.market_project_id) ? r.market_project_id : r.project_id ? bySite.get(r.project_id) : undefined;
      const c = parseCorners(r.corners);
      return pinId && c ? [{ id: r.id, name: r.name, url: mediaUrl(r.image_path)!, corners: c, opacity: Number(r.opacity), pinId }] : [];
    });
  }

  return (
    <>
      <Flash sp={sp} />
      <div className="top">
        <div>
          <h1>{shortlist ? "My shortlist" : "Market map"}</h1>
          <p className="sub">
            {shortlist
              ? `${starred.size} saved project${starred.size === 1 ? "" : "s"}. Only you can see your shortlist.`
              : places?.length ? `${places.length} projects across ${regions.length} areas` : "No market data yet"}
            {updated && ` · last updated ${updated}`}
          </p>
        </div>
        <div className="actions">
          <a className="btn light" href={`/dashboard/export${filterQuery(sp)}`} download>Download Excel (CSV)</a>
        </div>
      </div>

      {/* key: a new form whenever the address changes, so the boxes never keep old choices (e.g. after "Clear") */}
      <form key={filterQuery(sp, { view: sp.view })} className="card list-tools mm-filters" role="search" action="/dashboard">
        <AutoSubmit />
        {view === "map" && <input type="hidden" name="view" value="map" />}
        {shortlist && <input type="hidden" name="fav" value="1" />}
        <label className="f grow">Search
          <input type="search" name="q" defaultValue={sp.q ?? ""} placeholder="Project, developer or district" />
        </label>
        <label className="f">Area
          <select name="region" defaultValue={sp.region ?? ""}>
            <option value="">All areas</option>
            {regions.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>
        {dests.length > 0 && (
          <label className="f">District
            <select name="destination" defaultValue={dests.includes(sp.destination ?? "") ? sp.destination : ""}>
              <option value="">All districts</option>
              {dests.map((d) => <option key={d} value={d}>{d.split("\n")[0]}</option>)}
            </select>
          </label>
        )}
        <label className="f">Unit type
          <select name="category" defaultValue={sp.category ?? ""}>
            <option value="">Any type</option>
            {CATEGORIES.filter((c) => c !== "other").map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
          </select>
        </label>
        <label className="f">Bedrooms
          <select name="beds" defaultValue={sp.beds ?? ""}>
            <option value="">Any</option><option value="0">Studio</option><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4+</option>
          </select>
        </label>
        <label className="f">Min price
          <select name="min" defaultValue={sp.min ?? ""}>
            <option value="">No min</option>
            {PRICE_STEPS.map((p) => <option key={p} value={p}>EGP {short(p)}</option>)}
          </select>
        </label>
        <label className="f">Max price
          <select name="max" defaultValue={sp.max ?? ""}>
            <option value="">No max</option>
            {PRICE_STEPS.map((p) => <option key={p} value={p}>EGP {short(p)}</option>)}
          </select>
        </label>
        <label className="f">Finishing
          <select name="finishing" defaultValue={sp.finishing ?? ""}>
            <option value="">Any</option>
            {FINISHING.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
        </label>
        <label className="f">Status
          <select name="status" defaultValue={sp.status ?? ""}>
            <option value="">Any</option>
            <option value="ready">Ready to move</option>
            <option value="under_construction">Under construction</option>
          </select>
        </label>
        {lists.length > 1 && (
          <label className="f">List
            <select name="list" defaultValue={sp.list ?? ""}>
              <option value="">All lists</option>
              {lists.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </label>
        )}
        {view === "list" && (
          <label className="f">Sort
            <select name="sort" defaultValue={sortArg(sp)}>
              {SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
        )}
        <button className="btn" type="submit">Search</button>
        {n > 0 && <Link className="btn link" href={`/dashboard${filterQuery({ fav: sp.fav }, { view: view === "map" ? "map" : undefined })}`}>Clear {n} filter{n === 1 ? "" : "s"}</Link>}
      </form>

      <div className="mm-bar">
        <p className="sub" role="status">
          {error ? "The list couldn't be loaded. Refresh the page." : view === "map"
            ? `${pins.length} of ${total} matching projects on the map${total > pins.length ? " (the others have no coordinates yet)" : ""}`
            : `${total} project${total === 1 ? "" : "s"}${n ? " match" : ""}${total > PER_PAGE ? ` · page ${page} of ${pages}` : ""}`}
        </p>
        <nav className="mm-toggle" aria-label="View">
          <Link href={`/dashboard${filterQuery(sp)}`} aria-current={view === "list" ? "page" : undefined}>List</Link>
          <Link href={`/dashboard${filterQuery(sp, { view: "map" })}`} aria-current={view === "map" ? "page" : undefined}>Map</Link>
        </nav>
      </div>

      {view === "map" ? (
        <MapView
          pins={pins} plans={plans} dir="ltr" cta="Open →" label="Map of matching projects" token={mapboxToken()} variant="portal"
          text={{ inView: "Projects on the map", count: "{n} projects", countOne: "1 project", satellite: "Satellite", streets: "Street map", draw: "Draw an area", finish: "Done", clear: "Clear area",
            drawHelp: "Click on the map to mark the corners of the area. Click the first point again, or Done, to finish.", none: "No projects in this part of the map. Zoom out or move the map." }}
        />
      ) : (
        <div className="scroll">
          <table className="mm-table">
            <thead><tr>
              <th scope="col" className="mm-tools"><span className="sr-only">Shortlist and compare</span></th>
              <th scope="col">Project</th><th scope="col">Area</th><th scope="col">Units</th>
              <th scope="col">Price (EGP)</th><th scope="col">Per m²</th><th scope="col">Size</th><th scope="col">Beds</th>
              <th scope="col">Delivery</th><th scope="col">Payment plan</th>
            </tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <td className="mm-tools">
                    <StarButton id={r.id} name={r.name} on={starred.has(r.id)} />
                    <CompareToggle id={r.id} name={r.name} />
                  </td>
                  <td>
                    <Link className="mm-name" href={`/dashboard/market/${r.id}${filterQuery(sp, { page: page > 1 ? String(page) : undefined })}`}>{r.name}</Link>
                    <span className="mm-dev">{r.developer}</span>
                    {r.project_id && <span className="badge yes">On website</span>}
                  </td>
                  <td>{r.region}{r.destination && r.destination !== r.region && <span className="mm-dev">{r.destination.split("\n")[0]}</span>}</td>
                  <td>
                    {r.units}
                    <span className="mm-dev">{(r.categories as string[]).map((c) => CATEGORY_LABEL[c] ?? c).join(", ")}</span>
                  </td>
                  <td className="nowrap num">{range(r.price_min, r.price_max)}</td>
                  <td className="nowrap num">{range(r.ppm_min, r.ppm_max)}</td>
                  <td className="nowrap num">{area(r.bua_min, r.bua_max)}</td>
                  <td className="nowrap">{beds(r.beds_min, r.beds_max)}</td>
                  <td><span className={`badge ${r.status === "ready" ? "yes" : "new"}`}>{STATUS[r.status]}</span><span className="mm-dev">{r.delivery}</span></td>
                  <td className="mm-plan">{planSummary(r.payment_plan)}</td>
                </tr>
              ))}
              {!list.length && (
                <tr><td colSpan={10} className="sub">
                  {shortlist && !starred.size ? <>Your shortlist is empty. Tap ☆ next to a project to save it here.</>
                    : places?.length ? "No projects match these filters." : <>No market data yet. An admin can add it in <Link href="/admin/market-import">Admin → Market data import</Link>.</>}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {view === "list" && pages > 1 && (
        <nav className="mm-pager" aria-label="Pages">
          {page > 1 && <Link className="btn light" href={`/dashboard${filterQuery(sp, { page: String(page - 1) })}`}>← Previous</Link>}
          <span className="sub">Page {page} of {pages}</span>
          {page < pages && <Link className="btn light" href={`/dashboard${filterQuery(sp, { page: String(page + 1) })}`}>Next →</Link>}
        </nav>
      )}
      <CompareBar />
    </>
  );
}

function planSummary(plan: string | null) {
  const lines = (plan ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return "—";
  return <>{lines[0]}{lines.length > 1 && <span className="mm-more-plans">+{lines.length - 1} more option{lines.length > 2 ? "s" : ""}</span>}</>;
}
