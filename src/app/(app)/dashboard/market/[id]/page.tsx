import Link from "next/link";
import { notFound } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import { CATEGORY_LABEL } from "@/lib/market/normalize";
import { filterQuery, type MarketFilters } from "@/lib/market/filters";
import { fmtInt } from "@/lib/market/format";
import { deliveryShort, mainOption, parsePlan, planLong } from "@/lib/market/plan";
import { mediaUrl } from "@/lib/data";
import { StarButton } from "@/components/admin/StarButton";
import { CompareToggle } from "@/components/admin/Compare";
import { QuickCalc, SendButton, UnitBar, UnitsTable, type UnitRow } from "@/components/admin/ProjectUnits";
import { Ic } from "@/components/admin/PortalIcons";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const n = (v: unknown) => (v == null ? null : Number(v));
const one = <T,>(v: T | T[] | null | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

// A project, partner view (design: PortalProject). Market data from the Excel lists, plus the
// linked website project's partner-only details (commission, documents) and master plan.
export default async function MarketProject({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<MarketFilters> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const supa = await serverClient();
  const [{ data: p }, { count: fav }, { data: mplans }] = await Promise.all([
    supa
      .from("market_projects")
      .select("*, units:market_units(*), site:projects(id, slug, is_published, cover_image_url, brochure_url, master_plan_url, nearby_en, developer:developers(name_en, slug, logo_url, logo_on_dark, is_reviewed))")
      .eq("id", id)
      .order("sort_order", { referencedTable: "market_units" })
      .maybeSingle(),
    supa.from("favorites").select("market_project_id", { count: "exact", head: true }).eq("market_project_id", id),
    supa.from("master_plans").select("id, name, image_path, project_id, market_project_id").eq("is_published", true).eq("market_project_id", id).limit(3),
  ]);
  if (!p) notFound();

  const site = one(p.site) as any;
  const dev = one(site?.developer) as any;
  const since = new Date(Date.now() - 60 * 864e5).toISOString();
  const [{ data: priv }, { data: sitePlans }, { data: moved }, { data: soldOut }] = await Promise.all([
    site?.id ? supa.from("project_private").select("commission_pct, units_available, payment_details, internal_notes, documents").eq("project_id", site.id).maybeSingle() : Promise.resolve({ data: null }),
    site?.id && !(mplans ?? []).length ? supa.from("master_plans").select("id, name, image_path").eq("is_published", true).eq("project_id", site.id).limit(3) : Promise.resolve({ data: [] }),
    // Recent changes from the price imports (19-price-changes.sql)
    supa.from("market_price_changes").select("phase, unit_type, bedrooms, bua_from, was_from, now_from, changed_at").eq("market_key", p.key).gte("changed_at", since).order("changed_at", { ascending: false }).limit(12),
    supa.from("market_units_sold").select("phase, unit_type, bedrooms, bua_from, price_from, sold_at").eq("market_key", p.key).gte("sold_at", since).order("sold_at", { ascending: false }).limit(12),
  ]);
  const recent = [
    ...(moved ?? []).map((m: any) => ({ at: m.changed_at as string, unit: m, kind: Number(m.now_from) > Number(m.was_from) ? "up" : "down", was: Number(m.was_from), now: Number(m.now_from) })),
    ...(soldOut ?? []).map((m: any) => ({ at: m.sold_at as string, unit: m, kind: "sold", was: m.price_from == null ? null : Number(m.price_from), now: null as number | null })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12);
  const plan = (mplans?.[0] ?? sitePlans?.[0]) as { id: string; name: string; image_path: string } | undefined;

  const units = (p.units ?? []) as any[];
  const rows: UnitRow[] = units.map((u) => ({
    id: u.id, type: u.unit_type || CATEGORY_LABEL[u.category] || "Unit", phase: u.phase || "", category: u.category || "other",
    categoryLabel: CATEGORY_LABEL[u.category] ?? "Other", beds: u.bedrooms,
    bua: [n(u.bua_from), n(u.bua_to)], garden: [n(u.garden_from), n(u.garden_to)], land: [n(u.land_from), n(u.land_to)],
    price: [n(u.price_from), n(u.price_to)], ppm: [n(u.ppm_from), n(u.ppm_to)], finishing: u.finishing || "",
    plan: u.payment_plan || p.payment_plan || "",
  }));
  const vals = (a: (number | null)[]) => a.filter((x): x is number => x != null);
  const prices = vals(rows.flatMap((u) => u.price));
  const sizes = vals(rows.flatMap((u) => u.bua));
  const pMin = prices.length ? Math.min(...prices) : null;
  const [sMin, sMax] = sizes.length ? [Math.min(...sizes), Math.max(...sizes)] : [null, null];

  // Payment plans: each distinct plan text, with the unit types it applies to.
  const groups = new Map<string, Set<string>>();
  for (const u of rows) if (u.plan) groups.set(u.plan, (groups.get(u.plan) ?? new Set()).add(u.type));
  // One card per distinct plan (the same plan is often written differently in each unit row).
  const allOpts = [...new Map(parsePlan([...groups.keys()].join("\n")).map((o) => [planLong(o) + (o.extra ? `+${o.extra}` : ""), o])).values()];
  const main = mainOption(allOpts);

  const updatedAt = new Date(p.updated_at);
  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(d);
  const updated = day(updatedAt) === day(new Date()) ? "today" : new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", day: "numeric", month: "long", year: "numeric" }).format(updatedAt);
  const ready = p.status === "ready";
  const commission = priv?.commission_pct != null ? Number(priv.commission_pct) : null;
  const where = [p.destination?.split("\n")[0], p.region].filter((x: string | undefined, i: number, a: (string | undefined)[]) => x && a.indexOf(x) === i).join(", ");

  // Documents: partner-only files (signed links, 1 hour) and the website's brochure / master plan.
  const files: { name: string; path: string }[] = (priv?.documents as any[]) ?? [];
  const signed = files.length ? (await supa.storage.from("documents").createSignedUrls(files.map((d) => d.path), 3600)).data ?? [] : [];
  const docs: { name: string; href: string; kind: string }[] = [
    ...files.map((d, i) => ({ name: d.name, href: signed[i]?.signedUrl ?? "", kind: (d.path.split(".").pop() ?? "").toUpperCase() })),
    ...(site?.brochure_url ? [{ name: "Brochure", href: mediaUrl(site.brochure_url), kind: "PDF" }] : []),
    ...(site?.master_plan_url ? [{ name: "Master plan", href: mediaUrl(site.master_plan_url), kind: (site.master_plan_url.split(".").pop() ?? "").toUpperCase() }] : []),
  ].filter((d) => d.href);

  const facts: [string, string, string?][] = ([
    ["From", pMin ? `EGP ${fmtInt(pMin)}` : "On request"],
    ["Sizes", sMin != null ? (sMin === sMax ? `${fmtInt(sMin)} m²` : `${fmtInt(sMin)} – ${fmtInt(sMax)} m²`) : ""],
    ["Down payment", main?.down != null ? (main.down >= 100 ? "Cash" : `${main.down}%`) : ""],
    ["Instalments", main?.years != null && main.years >= 1 ? `${main.years} year${main.years === 1 ? "" : "s"}` : ""],
    ["Delivery", deliveryShort(p.delivery, p.status)],
    [priv?.units_available != null ? "Units left" : "Unit types", priv?.units_available != null ? String(priv.units_available) : String(rows.length)],
    ...(commission != null ? [["Commission", `${commission}%`, "comm"]] : []),
  ] as [string, string, string?][]).filter(([, v]) => v && v !== "—");

  const extra = ([
    ["Finishing", p.finishing], ["Maintenance", p.maintenance], ["Club fees", p.club_fees], ["Parking", p.parking_fees],
    ["Project size", p.project_area], ["Phases", p.phases], ["Building types", p.unit_kinds],
    ["Engineering consultant", p.consultant], ["Land allocation", p.land_allocation], ["Ministerial decree", p.ministerial_decree], ["Launches", p.launches],
  ] as [string, string | null][]).filter(([, v]) => v && v !== "—");
  const nearby = String(site?.nearby_en ?? "").split("\n").map((l) => l.split("|").map((x) => x.trim())).filter((l) => l[0]);
  const backQ = filterQuery(sp, { page: sp.page, view: sp.view });

  return (
    <>
      <Link className="back" href={`/dashboard${backQ}`}><Ic.back /> Back to results</Link>
      <div className="pj-tags">
        <span className={`tag ${ready ? "tag-dark" : ""}`}>{ready ? "Ready to move" : "Off-plan"}</span>
        {dev?.is_reviewed && <span className="tag"><Ic.check /> Dose reviewed</span>}
        <span className="tag">Prices updated {updated}</span>
      </div>
      <header className="pj-head">
        <div>
          <h1 className="pj-name">{p.name}</h1>
          <p className="sub">{[p.developer, where].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="pj-acts">
          <StarButton id={p.id} name={p.name} on={!!fav} />
          <CompareToggle id={p.id} name={p.name} withText />
          {site?.slug && site.is_published && <a className="btn light" href={`/en/projects/${site.slug}`} target="_blank" rel="noopener"><Ic.globe /> Website</a>}
          <SendButton projectId={p.id} />
        </div>
      </header>

      <dl className="pj-facts">
        {facts.map(([k, v, c]) => <div key={k} className={c}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>

      <div className="pj-grid">
        <div className="pj-main">
          <UnitsTable units={rows} updated={updated} />

          {(plan || p.map_url || nearby.length > 0) && (
            <section className="pp-card pj-plan" aria-labelledby="mp-h">
              <div className="pu-top">
                <h2 id="mp-h">Master plan &amp; location</h2>
                <div className="pj-plan-acts">
                  {plan && <Link className="btn light sm" href={`/dashboard?view=map&q=${encodeURIComponent(p.name)}`}><Ic.map /> Open on the map</Link>}
                  {plan && <a className="btn sm" href={mediaUrl(plan.image_path)} download target="_blank" rel="noopener"><Ic.download /> Download plan</a>}
                  {!plan && p.map_url && /^https?:\/\//.test(p.map_url) && <a className="btn light sm" href={p.map_url} target="_blank" rel="noopener noreferrer"><Ic.pin /> Google Maps</a>}
                </div>
              </div>
              <div className={plan ? "pj-plan-in" : undefined}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {plan && <a href={mediaUrl(plan.image_path)} target="_blank" rel="noopener" className="pj-plan-img"><img src={mediaUrl(plan.image_path)} alt={`${p.name} master plan`} loading="lazy" /><span className="tag tag-dark">{p.name} · master plan</span></a>}
                <div>
                  {nearby.length > 0 && (
                    <>
                      <p className="lbl">Nearby</p>
                      <ul className="pj-near">{nearby.map(([place, mins], i) => <li key={i}><span>{place}</span>{mins && <b>{mins}</b>}</li>)}</ul>
                    </>
                  )}
                  {plan && p.map_url && /^https?:\/\//.test(p.map_url) && <p><a className="pj-link" href={p.map_url} target="_blank" rel="noopener noreferrer">Open the location in Google Maps ↗</a></p>}
                </div>
              </div>
            </section>
          )}

          {(extra.length > 0 || p.facilities || p.company_profile) && (
            <section className="pp-card" aria-labelledby="dt-h">
              <h2 id="dt-h">Details</h2>
              {extra.length > 0 && <dl className="pj-dl">{extra.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
              {p.facilities && <><p className="lbl pj-lbl">Facilities</p><p className="pj-text">{p.facilities}</p></>}
              {p.company_profile && <><p className="lbl pj-lbl">About the developer</p><p className="pj-text">{p.company_profile}</p></>}
            </section>
          )}
        </div>

        <aside className="pj-side" aria-label="Plans, documents and developer">
          {groups.size > 0 && (
            <section aria-labelledby="pl-h">
              <p className="lbl pj-side-h" id="pl-h">Payment plans</p>
              <ul className="pj-plans">
                {allOpts.map((o, i) => (
                  <li key={i} className={o === main ? "main" : undefined}>
                    {o === main && <span className="pj-plans-k">Longest plan</span>}
                    <b>{planLong(o)}</b>
                    {o.extra > 0 || o.down == null ? <small>{o.text}</small> : null}
                  </li>
                ))}
                {p.cash_discount && <li><b>Cash</b><small>{/^\s*\d+(\.\d+)?\s*%\s*$/.test(p.cash_discount) ? `${p.cash_discount.trim()} discount on the full price` : p.cash_discount}</small></li>}
              </ul>
              {groups.size > 1 && <p className="help">Plans differ by unit type. The calculator uses the plan of the unit you tick.</p>}
            </section>
          )}
          <QuickCalc units={rows} />

          {recent.length > 0 && (
            <section className="pp-card pj-moves" aria-labelledby="mv-h">
              <p className="lbl" id="mv-h">Recent changes · last 60 days</p>
              <ul>
                {recent.map((r, i) => (
                  <li key={i}>
                    <span className={`mi-tag k-${r.kind}`}>{r.kind === "up" ? "Price up" : r.kind === "down" ? "Price down" : "Sold out"}</span>
                    <span className="pj-mv-u">
                      <b>{[r.unit.phase, r.unit.unit_type].filter(Boolean).join(" · ") || "Unit"}</b>
                      <small>
                        {[r.unit.bedrooms != null ? `${r.unit.bedrooms} bed` : "", r.unit.bua_from != null ? `${fmtInt(Number(r.unit.bua_from))} m²` : ""].filter(Boolean).join(" · ")}
                        {r.kind === "sold" ? (r.was != null ? ` · was EGP ${fmtInt(r.was)}` : "") : ` · EGP ${fmtInt(r.was)} → ${fmtInt(r.now)}`}
                      </small>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(priv?.payment_details || priv?.internal_notes) && (
            <section className="pp-card pj-notes" aria-labelledby="nt-h">
              <p className="lbl" id="nt-h">For partners only</p>
              {priv.payment_details && <p className="pj-text">{priv.payment_details}</p>}
              {priv.internal_notes && <p className="pj-text">{priv.internal_notes}</p>}
            </section>
          )}

          <section className="pp-card" aria-labelledby="dc-h">
            <div className="pj-docs-h"><p className="lbl" id="dc-h">Documents</p>{docs.length > 0 && <small>Tap to download</small>}</div>
            {docs.length ? (
              <ul className="pj-docs">
                {docs.map((d) => (
                  <li key={d.href}><a href={d.href} target="_blank" rel="noopener noreferrer" download><Ic.doc /><span>{d.name}</span><small>{d.kind}</small><Ic.download /></a></li>
                ))}
              </ul>
            ) : <p className="help">No documents yet. An admin adds brochures and price sheets in the project&rsquo;s partner details.</p>}
          </section>

          {(dev || p.developer) && (
            <section className="pp-card pj-dev">
              <span className={`pj-dev-logo${dev?.logo_url && dev.logo_on_dark ? " dark" : ""}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {dev?.logo_url ? <img src={mediaUrl(dev.logo_url)} alt="" /> : <span aria-hidden="true">{(dev?.name_en || p.developer || "?")[0]}</span>}
              </span>
              <div>
                <p className="lbl acc">Developer</p>
                <p className="pj-dev-n">{dev?.name_en || p.developer}</p>
                <Link className="pj-link" href={`/dashboard?q=${encodeURIComponent(p.developer || dev?.name_en || "")}`}>All their projects <Ic.arrow /></Link>
              </div>
            </section>
          )}
        </aside>
      </div>
      <UnitBar units={rows} />
    </>
  );
}
