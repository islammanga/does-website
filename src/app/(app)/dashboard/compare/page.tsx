import Link from "next/link";
import { serverClient } from "@/lib/supabase/server";
import { CATEGORY_LABEL } from "@/lib/market/normalize";
import { area, beds, fmtInt, range } from "@/lib/market/format";
import { OpenSavedPicks, SyncPicks } from "@/components/admin/Compare";
import { MAX_COMPARE } from "@/lib/market/compare";
import { StarButton } from "@/components/admin/StarButton";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUS: Record<string, string> = { ready: "Ready to move", under_construction: "Under construction" };

type Unit = Record<string, any>;
const nums = (units: Unit[], a: string, b?: string) =>
  units.flatMap((u) => [u[a], b ? u[b] : null]).filter((x) => x != null).map(Number);
const lo = (a: number[]) => (a.length ? Math.min(...a) : null);
const hi = (a: number[]) => (a.length ? Math.max(...a) : null);

// Side-by-side comparison of 2–4 market projects: /dashboard/compare?ids=a,b,c
export default async function ComparePage({ searchParams }: { searchParams: Promise<{ ids?: string }> }) {
  const sp = await searchParams;
  const ids = [...new Set((sp.ids ?? "").split(",").map((s) => s.trim()).filter((s) => UUID.test(s)))].slice(0, MAX_COMPARE);
  const supa = await serverClient();

  if (ids.length < 2) {
    const { data: favs } = await supa.from("favorites").select("market_project_id").order("created_at", { ascending: false }).limit(MAX_COMPARE);
    const favIds = (favs ?? []).map((f) => f.market_project_id as string);
    return (
      <>
        <div className="top"><div><h1>Compare projects</h1><p className="sub">See 2 to {MAX_COMPARE} projects side by side.</p></div></div>
        {!sp.ids && <OpenSavedPicks />}
        <div className="card">
          <p>Tick <b>Compare</b> next to 2 to {MAX_COMPARE} projects in the <Link href="/dashboard">market map</Link>, then press <b>Compare now</b> at the bottom of the screen.</p>
          {favIds.length >= 2 && (
            <p><Link className="btn gold" href={`/dashboard/compare?ids=${favIds.join(",")}`}>Compare my shortlist{favIds.length === MAX_COMPARE ? ` (latest ${MAX_COMPARE})` : ""}</Link></p>
          )}
        </div>
      </>
    );
  }

  const [{ data }, { data: favs }] = await Promise.all([
    supa.from("market_projects").select("*, units:market_units(*), site:projects(slug, is_published)").in("id", ids),
    supa.from("favorites").select("market_project_id").in("market_project_id", ids),
  ]);
  const starred = new Set((favs ?? []).map((f) => f.market_project_id as string));
  const projects = ids.map((id) => (data ?? []).find((p) => p.id === id)).filter(Boolean) as any[];

  const cols = projects.map((p) => {
    const units = (p.units ?? []) as Unit[];
    const plans = [...new Set(units.map((u) => u.payment_plan || p.payment_plan).filter(Boolean))] as string[];
    const cats = new Map<string, number>();
    for (const u of units) cats.set(u.category, (cats.get(u.category) ?? 0) + 1);
    const site = Array.isArray(p.site) ? p.site[0] : p.site;
    return {
      p, site, units, plans, cats,
      priceMin: lo(nums(units, "price_from")), priceMax: hi(nums(units, "price_from", "price_to")),
      ppmMin: lo(nums(units, "ppm_from")), ppmMax: hi(nums(units, "ppm_from", "ppm_to")),
      buaMin: lo(nums(units, "bua_from")), buaMax: hi(nums(units, "bua_from", "bua_to")),
      bedMin: lo(nums(units, "bedrooms")), bedMax: hi(nums(units, "bedrooms")),
    };
  });
  const best = (k: "priceMin" | "ppmMin") => {
    const v = cols.map((c) => c[k]).filter((x): x is number => x != null);
    return v.length > 1 ? Math.min(...v) : null;
  };
  const bestPrice = best("priceMin"), bestPpm = best("ppmMin");
  const without = (id: string) => ids.filter((x) => x !== id).join(",");

  const rows: [string, (c: (typeof cols)[number]) => React.ReactNode][] = [
    ["Developer", (c) => c.p.developer || "—"],
    ["Area", (c) => [c.p.destination, c.p.region].filter((x: string, i: number, a: string[]) => x && a.indexOf(x) === i).join(", ") || "—"],
    ["Status", (c) => STATUS[c.p.status] ?? c.p.status],
    ["Delivery", (c) => c.p.delivery || "—"],
    ["Starting price (EGP)", (c) => <span className={c.priceMin != null && c.priceMin === bestPrice ? "cmp-best" : ""}>{fmtInt(c.priceMin)}{c.priceMin === bestPrice && c.priceMin != null && <small> lowest</small>}</span>],
    ["Price range (EGP)", (c) => range(c.priceMin, c.priceMax)],
    ["Price per m² (EGP)", (c) => <span className={c.ppmMin != null && c.ppmMin === bestPpm ? "cmp-best" : ""}>{range(c.ppmMin, c.ppmMax, fmtInt)}{c.ppmMin === bestPpm && c.ppmMin != null && <small> lowest</small>}</span>],
    ["Unit sizes (BUA)", (c) => area(c.buaMin, c.buaMax)],
    ["Bedrooms", (c) => beds(c.bedMin, c.bedMax)],
    ["Unit types", (c) => [...c.cats].map(([k, n]) => `${CATEGORY_LABEL[k] ?? k} (${n})`).join(", ") || "—"],
    ["Finishing", (c) => c.p.finishing || "—"],
    ["Payment plans", (c) => c.plans.length
      ? <ul className="cmp-plans">{c.plans.flatMap((pl) => pl.split("\n")).filter((l) => l.trim()).slice(0, 8).map((l, i) => <li key={i}>{l}</li>)}</ul>
      : "—"],
    ["Cash discount", (c) => c.p.cash_discount || "—"],
    ["Maintenance", (c) => c.p.maintenance || "—"],
    ["Club fees", (c) => c.p.club_fees || "—"],
    ["Parking", (c) => c.p.parking_fees || "—"],
    ["Project size", (c) => c.p.project_area || "—"],
    ["Links", (c) => (
      <span className="cmp-links">
        <Link href={`/dashboard/market/${c.p.id}`}>All {c.units.length} units →</Link>
        {c.p.map_url && /^https?:\/\//.test(c.p.map_url) && <a href={c.p.map_url} target="_blank" rel="noopener noreferrer">Google Maps ↗</a>}
        {c.site?.slug && c.site.is_published && <a href={`/en/projects/${c.site.slug}`} target="_blank" rel="noopener">Website ↗</a>}
      </span>
    )],
  ];

  return (
    <>
      <SyncPicks picks={projects.map((p) => ({ id: p.id, name: p.name }))} />
      <div className="top">
        <div><h1>Compare projects</h1><p className="sub">{projects.length} projects side by side. Lowest starting price and price per m² are marked.</p></div>
        <div className="actions"><Link className="btn light" href="/dashboard">← Back to the market map</Link></div>
      </div>
      {projects.length < ids.length && <p className="notice">Some projects are no longer in the market data and were left out.</p>}
      <div className="scroll">
        <table className="cmp-table">
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">Detail</span></th>
              {cols.map((c) => (
                <th scope="col" key={c.p.id}>
                  <Link className="mm-name" href={`/dashboard/market/${c.p.id}`}>{c.p.name}</Link>
                  <span className="cmp-head-tools">
                    <StarButton id={c.p.id} name={c.p.name} on={starred.has(c.p.id)} />
                    {cols.length > 2 && <Link className="cmp-remove" href={`/dashboard/compare?ids=${without(c.p.id)}`} aria-label={`Remove ${c.p.name} from the comparison`}>Remove</Link>}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, cell]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {cols.map((c) => <td key={c.p.id}>{cell(c)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
