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
import { activeFilters, filterArgs, filterQuery, FINISHING, sortArg, SORTS, type MarketFilters } from "@/lib/market/filters";
import { fmtInt, range } from "@/lib/market/format";
import { deliveryShort, mainOption, parsePlan, planShort } from "@/lib/market/plan";
import { StarButton } from "@/components/admin/StarButton";
import { CompareBar, CompareToggle } from "@/components/admin/Compare";
import { Flash } from "@/components/admin/Shell";
import { requireMember } from "@/lib/auth";
import { Ic } from "@/components/admin/PortalIcons";

const PER_PAGE = 30;
const BUDGETS: [string, string, string | undefined][] = [["3M – 5M", "3000000", "5000000"], ["5M – 10M", "5000000", "10000000"], ["10M – 25M", "10000000", "25000000"], ["25M+", "25000000", undefined]];
const BEDS: [string, string][] = [["1", "1 bed"], ["2", "2 beds"], ["3", "3 beds"], ["4", "4+"]];
const STATUSES: [string, string][] = [["ready", "Ready to move"], ["under_construction", "Off-plan"]];

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour: "numeric", hourCycle: "h23" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

// Find a project (design: PortalFind). Every project and unit price from the imported
// Excel lists (Admin → Price import). Members only (see layout).
const MAP_TEXT = {
  inView: "Projects on the map", count: "{n} projects", countOne: "1 project", satellite: "Satellite", streets: "Street", draw: "Draw an area", finish: "Done", clear: "Clear area",
  drawHelp: "Click on the map to mark the corners of the area. Click the first point again, or Done, to finish.", none: "No projects in this part of the map. Zoom out or move the map.",
  onMap: "On the map", zoomIn: "Zoom in", zoomOut: "Zoom out", close: "Close",
};

export default async function Dashboard({ searchParams }: { searchParams: Promise<MarketFilters & { saved?: string; error?: string }> }) {
  const sp = await searchParams;
  const me = await requireMember();
  const supa = await serverClient();
  const view = sp.view === "map" ? "map" : "list";
  const page = Math.max(1, Math.min(200, Number(sp.page) || 1));
  const args = filterArgs(sp);
  const saved = sp.fav === "1";

  const [{ data: places }, { data: rows, error }, { data: last }, { data: favs }] = await Promise.all([
    allRows<{ list_name: string; region: string; destination: string; developer: string }>((a, b) => supa.from("market_projects").select("list_name, region, destination, developer").order("id").range(a, b)),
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
  if (!error && !list.length && page > 1) redirect(`/dashboard${filterQuery(sp, { view: view === "map" ? "map" : undefined })}`);
  const total = Number(list[0]?.total ?? 0);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));

  // Commission, from the linked website project's partner-only details.
  const siteIds = [...new Set(list.map((r) => r.project_id).filter(Boolean))] as string[];
  const { data: priv } = siteIds.length && view === "list"
    ? await supa.from("project_private").select("project_id, commission_pct").in("project_id", siteIds)
    : { data: [] as { project_id: string; commission_pct: number | null }[] };
  const commission = new Map((priv ?? []).filter((r) => r.commission_pct != null).map((r) => [r.project_id, Number(r.commission_pct)]));

  const regions = [...new Set((places ?? []).map((p) => p.region))].filter(Boolean).sort();
  const dests = [...new Set((places ?? []).filter((p) => !sp.region || p.region === sp.region).map((p) => p.destination))]
    .filter((d) => d && d !== sp.region).sort();
  const lists = [...new Set((places ?? []).map((p) => p.list_name))].sort();
  const devCount = new Set((places ?? []).map((p) => p.developer).filter(Boolean)).size;
  const n = activeFilters(sp);
  const updatedAt = last?.[0]?.updated_at ? new Date(last[0].updated_at) : null;
  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(d);
  const updated = !updatedAt ? null : day(updatedAt) === day(new Date()) ? "Today"
    : new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", day: "numeric", month: "short" }).format(updatedAt);
  const firstName = (me.full_name || "").trim().split(/\s+/)[0];
  const keepView = view === "map" ? "map" : undefined;

  // A chip: a link that sets (or, when already on, clears) one or two filters.
  const chip = (label: string, set: Record<string, string | undefined>, on: boolean) => {
    const extra: Record<string, string | undefined> = { page: undefined, view: keepView };
    for (const [k, v] of Object.entries(set)) extra[k] = on ? undefined : v;
    return <Link key={label} className="chip" href={`/dashboard${filterQuery(sp, extra)}`} aria-current={on ? "true" : undefined} scroll={false}>{label}</Link>;
  };
  const anyChip = (label: string, keys: string[], on: boolean) =>
    <Link key={label} className="chip" href={`/dashboard${filterQuery(sp, { ...Object.fromEntries(keys.map((k) => [k, undefined])), page: undefined, view: keepView })}`} aria-current={on ? "true" : undefined} scroll={false}>{label}</Link>;

  // Map pins: every match on the Map view; the projects on this page for the side map beside the list.
  const pins: Pin[] = list.filter((r) => r.latitude != null).map((r) => ({
      id: r.id, lat: Number(r.latitude), lng: Number(r.longitude), name: r.name,
      href: `/dashboard/market/${r.id}${filterQuery(sp, view === "map" ? { view: "map" } : { page: page > 1 ? String(page) : undefined })}`,
      meta: [r.developer, r.destination || r.region].filter(Boolean).join(" · "),
      price: r.price_min ? `from EGP ${range(r.price_min, null)}` : "Price on request", img: "", status: r.status === "ready" ? "Ready to move" : "Off-plan",
    }));

  let plans: MapPlan[] = [];
  if (pins.length) {
    const { data: mp } = await supa.from("master_plans").select("id,name,image_path,corners,opacity,project_id,market_project_id").eq("is_published", true).limit(1000);
    const shown = new Set(pins.map((p) => p.id));
    const bySite = new Map(list.filter((r) => r.project_id).map((r) => [r.project_id as string, r.id as string]));
    plans = (mp ?? []).flatMap((r) => {
      const pinId = r.market_project_id && shown.has(r.market_project_id) ? r.market_project_id : r.project_id ? bySite.get(r.project_id) : undefined;
      const c = parseCorners(r.corners);
      return pinId && c ? [{ id: r.id, name: r.name, url: mediaUrl(r.image_path)!, corners: c, opacity: Number(r.opacity), pinId }] : [];
    });
  }

  const moreOn = [sp.destination, sp.category, sp.finishing, sp.list].filter(Boolean).length;
  const hidden = (keys: readonly (keyof MarketFilters)[]) => keys.map((k) => (sp[k] ? <input key={k} type="hidden" name={k} value={sp[k]} /> : null));

  return (
    <>
      <Flash sp={sp} />
      <header className="fd-head">
        <div>
          <p className="kick">{greeting()}{firstName ? `, ${firstName}` : ""}</p>
          <h1>Find the right project, <em>fast.</em></h1>
        </div>
        <dl className="fd-stats">
          <div><dt>projects</dt><dd>{fmtInt(places?.length ?? 0)}</dd></div>
          <div><dt>developers</dt><dd>{fmtInt(devCount)}</dd></div>
          {updated && <div><dt>prices updated</dt><dd className="acc">{updated}</dd></div>}
        </dl>
      </header>

      {/* key: a new form whenever the address changes, so the boxes never keep old choices */}
      <form key={filterQuery(sp, { view: sp.view })} className="fd-form" role="search" action="/dashboard">
        <AutoSubmit />
        {view === "map" && <input type="hidden" name="view" value="map" />}
        {hidden(["region", "min", "max", "status", "beds", "fav", "sort", "map"])}
        <label className="fd-search">
          <Ic.search />
          <span className="sr-only">Search</span>
          <input type="search" name="q" defaultValue={sp.q ?? ""} placeholder="Project, developer or area: try “R7” or “Tatweer”" />
          <span className="fd-count" aria-hidden="true">{fmtInt(total)} result{total === 1 ? "" : "s"}</span>
        </label>

        <div className="fd-chips" role="group" aria-label="Area">
          {anyChip("All areas", ["region", "destination"], !sp.region)}
          {regions.map((r) => chip(r, { region: r, destination: undefined }, sp.region === r))}
        </div>
        <div className="fd-chips">
          <span className="fd-group" role="group" aria-label="Budget">
            {anyChip("Any budget", ["min", "max"], !sp.min && !sp.max)}
            {BUDGETS.map(([l, lo, hi]) => chip(l, { min: lo, max: hi }, sp.min === lo && (sp.max ?? undefined) === hi))}
          </span>
          <span className="fd-group" role="group" aria-label="Status">
            {anyChip("Any status", ["status"], !sp.status)}
            {STATUSES.map(([k, l]) => chip(l, { status: k }, sp.status === k))}
          </span>
          <span className="fd-group" role="group" aria-label="Bedrooms">
            {anyChip("Any bedrooms", ["beds"], !sp.beds)}
            {BEDS.map(([k, l]) => chip(l, { beds: k }, sp.beds === k))}
          </span>
        </div>

        <details className="fd-more" open={moreOn > 0}>
          <summary>More filters{moreOn ? ` (${moreOn})` : ""}</summary>
          <div className="fd-more-in">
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
            <label className="f">Finishing
              <select name="finishing" defaultValue={sp.finishing ?? ""}>
                <option value="">Any</option>
                {FINISHING.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </label>
            {lists.length > 1 && (
              <label className="f">Price list
                <select name="list" defaultValue={sp.list ?? ""}>
                  <option value="">All lists</option>
                  {lists.map((l) => <option key={l} value={l}>{l}</option>)}
                </select>
              </label>
            )}
            <a className="btn light sm" href={`/dashboard/export${filterQuery(sp)}`} download><Ic.download /> Excel (CSV)</a>
          </div>
        </details>
      </form>

      <div className="fd-bar">
        <nav className="seg" aria-label="Show">
          <Link href={`/dashboard${filterQuery(sp, { fav: undefined, page: undefined, view: keepView })}`} aria-current={!saved ? "page" : undefined}>All</Link>
          <Link href={`/dashboard${filterQuery(sp, { fav: "1", page: undefined, view: keepView })}`} aria-current={saved ? "page" : undefined}>Saved · {starred.size}</Link>
        </nav>
        <p className="fd-n" role="status">
          {error ? "The list couldn't be loaded. Refresh the page." : view === "map"
            ? `${pins.length} of ${fmtInt(total)} on the map`
            : `${fmtInt(total)} project${total === 1 ? "" : "s"}${total > PER_PAGE ? ` · page ${page} of ${pages}` : ""}`}
          {n > 0 && <> · <Link href={`/dashboard${filterQuery({ fav: sp.fav }, { view: keepView })}`}>Clear {n} filter{n === 1 ? "" : "s"}</Link></>}
        </p>
        {view === "list" && (
          <form action="/dashboard" className="fd-sort">
            <AutoSubmit />
            {hidden(["q", "region", "destination", "category", "beds", "min", "max", "finishing", "status", "list", "fav", "map"])}
            <label><Ic.sort /><span className="sr-only">Sort</span>
              <select name="sort" defaultValue={sortArg(sp)}>{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            </label>
          </form>
        )}
        <nav className="seg" aria-label="View">
          <Link href={`/dashboard${filterQuery(sp)}`} aria-current={view === "list" ? "page" : undefined}>List</Link>
          <Link href={`/dashboard${filterQuery(sp, { view: "map" })}`} aria-current={view === "map" ? "page" : undefined}>Map</Link>
        </nav>
      </div>

      {view === "map" ? (
        <MapView pins={pins} plans={plans} dir="ltr" cta="Open →" label="Map of matching projects" token={mapboxToken()} variant="portal" text={MAP_TEXT} />
      ) : (
        <div className={`fd-res${pins.length ? " has-map" : ""}`}>
        <ul className="fc-list">
          {list.map((r) => {
            const plan = mainOption(parsePlan(r.payment_plan));
            const ready = r.status === "ready";
            const href = `/dashboard/market/${r.id}${filterQuery(sp, { page: page > 1 ? String(page) : undefined })}`;
            const comm = r.project_id ? commission.get(r.project_id) : undefined;
            return (
              <li key={r.id} className="fc">
                <CompareToggle id={r.id} name={r.name} />
                <Link href={href} className="fc-tile" tabIndex={-1} aria-hidden="true">
                  <span>{r.name.trim()[0]}</span>
                  <em className={ready ? "tag-ready" : "tag-off"}>{ready ? "Ready" : "Off-plan"}</em>
                </Link>
                <div className="fc-body">
                  <div className="fc-head">
                    <div>
                      <h2><Link href={href}>{r.name}</Link></h2>
                      <p>{[r.developer, r.destination && r.destination !== r.region ? r.destination.split("\n")[0] : null, r.region].filter(Boolean).join(" · ")}</p>
                    </div>
                    <StarButton id={r.id} name={r.name} on={starred.has(r.id)} />
                  </div>
                  <dl className="fc-stats">
                    <div><dt>From</dt><dd>{r.price_min ? `EGP ${fmtInt(r.price_min)}` : "On request"}</dd></div>
                    <div><dt>Plan</dt><dd>{planShort(plan)}</dd></div>
                    <div><dt>Delivery</dt><dd>{deliveryShort(r.delivery, r.status)}</dd></div>
                    <div><dt>Units</dt><dd>{r.units}</dd></div>
                    {comm != null && <div className="fc-comm"><dt>Commission</dt><dd>{comm}%</dd></div>}
                  </dl>
                </div>
              </li>
            );
          })}
          {!list.length && (
            <li className="fd-empty">
              {saved && !starred.size ? <>Nothing saved yet. Tap the ★ on a project to keep it here.</>
                : places?.length ? <>No projects match these filters. <Link href={`/dashboard${filterQuery({ fav: sp.fav })}`}>Clear the filters</Link></>
                  : <>No market data yet. An admin can add it in <Link href="/admin/market-import">Price import</Link>.</>}
            </li>
          )}
        </ul>
        {pins.length > 0 && (
          <div className="fd-side">
            <MapView pins={pins} plans={plans} dir="ltr" cta="Open →" label="Map of the projects on this page" token={mapboxToken()} variant="portal" side minWidth={1200} text={MAP_TEXT} />
          </div>
        )}
        </div>
      )}

      {view === "list" && pages > 1 && (
        <nav className="fd-pager" aria-label="Pages">
          {page > 1 ? <Link className="btn light sm" href={`/dashboard${filterQuery(sp, { page: String(page - 1) })}`}><Ic.back /> Previous</Link> : <span />}
          <span className="sub">Page {page} of {pages}</span>
          {page < pages ? <Link className="btn light sm" href={`/dashboard${filterQuery(sp, { page: String(page + 1) })}`}>Next <Ic.arrow /></Link> : <span />}
        </nav>
      )}
      <CompareBar />
    </>
  );
}
