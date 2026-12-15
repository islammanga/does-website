import Link from "next/link";
import { notFound } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import { CATEGORY_LABEL } from "@/lib/market/normalize";
import { filterQuery, type MarketFilters } from "@/lib/market/filters";
import { area, beds, fmtInt, range } from "@/lib/market/format";
import { StarButton } from "@/components/admin/StarButton";
import { CompareBar, CompareToggle } from "@/components/admin/Compare";

const STATUS: Record<string, string> = { ready: "Ready to move", under_construction: "Under construction" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function MarketProject({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<MarketFilters> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const supa = await serverClient();
  const [{ data: p }, { count: fav }] = await Promise.all([
    supa
      .from("market_projects")
      .select("*, units:market_units(*), site:projects(slug, is_published)")
      .eq("id", id)
      .order("sort_order", { referencedTable: "market_units" })
      .maybeSingle(),
    supa.from("favorites").select("market_project_id", { count: "exact", head: true }).eq("market_project_id", id),
  ]);
  if (!p) notFound();

  const units = (p.units ?? []) as any[];
  const site = Array.isArray(p.site) ? p.site[0] : p.site;
  const nums = (k: string, k2?: string) => units.flatMap((u) => [u[k], k2 ? u[k2] : null]).filter((x) => x != null).map(Number);
  const mm = (a: number[]) => (a.length ? [Math.min(...a), Math.max(...a)] as const : [null, null] as const);
  const [pMin, pMax] = mm(nums("price_from", "price_to"));
  const [mMin, mMax] = mm(nums("ppm_from", "ppm_to"));
  const [bMin, bMax] = mm(nums("bua_from", "bua_to"));

  // Units grouped by phase; payment plans with the unit types they apply to.
  const phases = [...new Set(units.map((u) => u.phase || ""))];
  const plans = new Map<string, Set<string>>();
  for (const u of units) {
    const k = u.payment_plan || p.payment_plan;
    if (k) plans.set(k, (plans.get(k) ?? new Set()).add(u.unit_type));
  }
  const backQ = filterQuery(sp, { page: sp.page, view: sp.view });

  const facts: [string, string][] = ([
    ["Price", range(pMin, pMax)],
    ["Price per m²", range(mMin, mMax, fmtInt)],
    ["Unit sizes (BUA)", area(bMin, bMax)],
    ["Delivery", p.delivery],
    ["Finishing", p.finishing],
    ["Cash discount", p.cash_discount],
    ["Maintenance", p.maintenance],
    ["Club fees", p.club_fees],
    ["Parking", p.parking_fees],
    ["Project size", p.project_area],
    ["Phases", p.phases],
    ["Building types", p.unit_kinds],
  ] as [string, string | null][]).filter((f): f is [string, string] => !!f[1] && f[1] !== "—");

  const legal = ([["Engineering consultant", p.consultant], ["Land allocation decision", p.land_allocation], ["Ministerial decree", p.ministerial_decree], ["Launches", p.launches]] as [string, string][])
    .filter(([, v]) => v);

  return (
    <>
      <p className="sub"><Link href={`/dashboard${backQ}`}>← Market map</Link></p>
      <div className="top">
        <div>
          <h1>{p.name}</h1>
          <p className="sub">
            {p.developer} · {[p.destination, p.region].filter((x, i, a) => x && a.indexOf(x) === i).join(", ")}{" "}
            <span className={`badge ${p.status === "ready" ? "yes" : "new"}`}>{STATUS[p.status]}</span>
          </p>
          <p className="help">From the list &ldquo;{p.list_name}&rdquo; · updated {new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", dateStyle: "medium" }).format(new Date(p.updated_at))}</p>
        </div>
        <div className="actions">
          <StarButton id={p.id} name={p.name} on={!!fav} withText />
          <CompareToggle id={p.id} name={p.name} withText />
          {p.map_url && /^https?:\/\//.test(p.map_url) && <a className="btn light" href={p.map_url} target="_blank" rel="noopener noreferrer">Open in Google Maps ↗</a>}
          {site?.slug && site.is_published && <a className="btn light" href={`/en/projects/${site.slug}`} target="_blank" rel="noopener">View on website ↗</a>}
          {site?.slug && <Link className="btn light" href={`/dashboard/projects/${site.slug}`}>Partner details</Link>}
        </div>
      </div>

      <div className="mm-facts">
        {facts.map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}
      </div>

      {plans.size > 0 && (
        <>
          <h2>Payment plans</h2>
          <ul className="mm-plans">
            {[...plans].map(([plan, types]) => (
              <li key={plan}>
                {plan.includes("\n")
                  ? <ol>{plan.split("\n").filter((l) => l.trim()).map((l, i) => <li key={i}>{l}</li>)}</ol>
                  : <b>{plan}</b>}
                {plans.size > 1 && <span className="help">For: {[...types].join(", ")}</span>}
              </li>
            ))}
          </ul>
        </>
      )}

      <h2>Units ({units.length})</h2>
      {phases.map((ph) => {
        const rows = units.filter((u) => (u.phase || "") === ph);
        const hasLand = rows.some((u) => u.land_from != null);
        const hasGarden = rows.some((u) => u.garden_from != null);
        return (
          <section key={ph || "all"} className="mm-phase">
            {phases.length > 1 && <h3>{ph || "Other units"}</h3>}
            <div className="scroll">
              <table className="mm-table">
                <thead><tr>
                  <th scope="col">Unit type</th><th scope="col">Beds</th><th scope="col">BUA</th>
                  {hasGarden && <th scope="col">Garden / outdoor</th>}
                  {hasLand && <th scope="col">Land</th>}
                  <th scope="col">Price (EGP)</th><th scope="col">Per m²</th><th scope="col">Finishing</th><th scope="col">Delivery</th>
                </tr></thead>
                <tbody>
                  {rows.map((u) => (
                    <tr key={u.id}>
                      <td>{u.unit_type}<span className="mm-dev">{CATEGORY_LABEL[u.category] ?? ""}</span></td>
                      <td className="nowrap">{beds(u.bedrooms)}</td>
                      <td className="nowrap num">{area(u.bua_from, u.bua_to)}</td>
                      {hasGarden && <td className="nowrap num">{u.garden_from != null ? area(u.garden_from, u.garden_to) : "—"}</td>}
                      {hasLand && <td className="nowrap num">{u.land_from != null ? area(u.land_from, u.land_to) : "—"}</td>}
                      <td className="nowrap num">{range(u.price_from, u.price_to, fmtInt)}</td>
                      <td className="nowrap num">{range(u.ppm_from, u.ppm_to, fmtInt)}</td>
                      <td>{u.finishing || "—"}</td>
                      <td>{u.delivery || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}

      {(p.company_profile || p.facilities || legal.length > 0) && (
        <div className="mm-more">
          {p.company_profile && <section className="card"><h2>About the developer</h2><p className="mm-text">{p.company_profile}</p></section>}
          {p.facilities && <section className="card"><h2>Facilities</h2><p className="mm-text">{p.facilities}</p></section>}
          {legal.length > 0 && (
            <section className="card">
              <h2>Licences</h2>
              <dl className="mm-dl">{legal.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            </section>
          )}
        </div>
      )}
      <CompareBar />
    </>
  );
}
