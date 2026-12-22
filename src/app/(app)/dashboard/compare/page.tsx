import Link from "next/link";
import { serverClient } from "@/lib/supabase/server";
import { CATEGORY_LABEL } from "@/lib/market/normalize";
import { fmtInt } from "@/lib/market/format";
import { OpenSavedPicks, SyncPicks } from "@/components/admin/Compare";
import { MAX_COMPARE } from "@/lib/market/compare";
import { areaText, loadCompare, parseIds } from "@/lib/market/compare-data";
import { deliveryShort, instalments, mainOption, parsePlan } from "@/lib/market/plan";
import { mediaUrl } from "@/lib/data";
import { requireMember } from "@/lib/auth";
import { Ic } from "@/components/admin/PortalIcons";

// Side by side (design: PortalCompare): /dashboard/compare?ids=a,b,c
// Highlights the lowest price, lowest down payment, longest plan, lightest quarterly payment and ready now.
export default async function ComparePage({ searchParams }: { searchParams: Promise<{ ids?: string }> }) {
  const sp = await searchParams;
  const ids = parseIds(sp.ids);
  const supa = await serverClient();

  if (ids.length < 2) {
    const { data: favs } = await supa.from("favorites").select("market_project_id").order("created_at", { ascending: false }).limit(MAX_COMPARE);
    const favIds = (favs ?? []).map((f) => f.market_project_id as string);
    return (
      <>
        <p className="kick">Compare</p>
        <h1>Side by side, <em>the best is easy to see.</em></h1>
        {!sp.ids && <OpenSavedPicks />}
        <div className="fd-empty cmp-empty">
          <p>Tick 2 to {MAX_COMPARE} projects in <Link href="/dashboard">Find a project</Link>, then press <b>Compare</b> in the bar at the bottom.</p>
          {favIds.length >= 2 && <Link className="btn gold" href={`/dashboard/compare?ids=${favIds.join(",")}`}>Compare my saved projects{favIds.length === MAX_COMPARE ? ` (latest ${MAX_COMPARE})` : ""}</Link>}
        </div>
      </>
    );
  }

  const me = await requireMember();
  const { cols } = await loadCompare(supa, ids);
  const siteIds = cols.map((c) => c.site?.id).filter(Boolean) as string[];
  const { data: priv } = siteIds.length ? await supa.from("project_private").select("project_id, commission_pct, units_available").in("project_id", siteIds) : { data: [] as any[] };
  const pv = new Map((priv ?? []).map((r: any) => [r.project_id, r]));
  const projects = cols.map((c) => c.p);
  const without = (id: string) => ids.filter((x) => x !== id).join(",");

  const fig = cols.map((c) => {
    const plan = mainOption(parsePlan(c.plans.join("\n")));
    const calc = instalments(c.priceMin, plan);
    const ready = c.p.status === "ready" || /ready/i.test(c.p.delivery ?? "");
    const extra = pv.get(c.site?.id);
    return { plan, calc, ready, comm: extra?.commission_pct != null ? Number(extra.commission_pct) : null, left: extra?.units_available ?? null };
  });
  const best = (vals: (number | null | undefined)[], dir: "min" | "max") => {
    const v = vals.filter((x): x is number => x != null);
    if (v.length < 2) return null;
    const b = dir === "min" ? Math.min(...v) : Math.max(...v);
    return v.every((x) => x === b) ? null : b; // no mark when every project is the same
  };
  const bPrice = best(cols.map((c) => c.priceMin), "min");
  const bDown = best(fig.map((f) => f.calc?.down), "min");
  const bYears = best(fig.map((f) => f.plan?.years), "max");
  const bQ = best(fig.map((f) => f.calc?.quarterly), "min");
  const anyReady = fig.some((f) => f.ready) && !fig.every((f) => f.ready);
  const mark = (on: boolean, word: string) => (on ? <span className="cmp-mark">{word}</span> : null);

  type Row = [string, (c: (typeof cols)[number], k: number) => React.ReactNode, ((k: number) => boolean)?];
  const rows: Row[] = [
    ["Starting price", (c) => <>{c.priceMin ? `EGP ${fmtInt(c.priceMin)}` : "On request"}{mark(c.priceMin != null && c.priceMin === bPrice, "Lowest")}</>, (k) => cols[k].priceMin != null && cols[k].priceMin === bPrice],
    ["Sizes", (c) => (c.buaMin != null ? `${fmtInt(c.buaMin)}${c.buaMax !== c.buaMin ? ` – ${fmtInt(c.buaMax)}` : ""} m²` : "—")],
    ["Down payment", (_, k) => { const f = fig[k]; return f.plan?.down == null ? "—" : f.plan.down >= 100 ? "Cash" : <>{f.plan.down}%{f.calc ? ` · EGP ${fmtInt(f.calc.down)}` : ""}{mark(f.calc?.down === bDown && bDown != null, "Lowest")}</>; }, (k) => bDown != null && fig[k].calc?.down === bDown],
    ["Instalments", (_, k) => { const y = fig[k].plan?.years; return y != null && y >= 1 ? <>{y} years{mark(y === bYears, "Longest")}</> : "—"; }, (k) => bYears != null && fig[k].plan?.years === bYears],
    ["Every quarter", (_, k) => { const q = fig[k].calc?.quarterly; return q != null ? <>≈ EGP {fmtInt(q)}{mark(q === bQ, "Lightest")}</> : "—"; }, (k) => bQ != null && fig[k].calc?.quarterly === bQ],
    ["Delivery", (c, k) => <>{deliveryShort(c.p.delivery, c.p.status)}{mark(anyReady && fig[k].ready, "Ready")}</>, (k) => anyReady && fig[k].ready],
    [fig.some((f) => f.left != null) ? "Units left" : "Unit types", (c, k) => (fig.some((f) => f.left != null) ? fig[k].left ?? "—" : [...c.cats].map(([x, n]) => `${CATEGORY_LABEL[x] ?? x} (${n})`).join(", ") || "—")],
    ["Bedrooms", (c) => (c.bedMin == null ? "—" : c.bedMin === c.bedMax ? String(c.bedMin) : `${c.bedMin} – ${c.bedMax}`)],
    ["Finishing", (c) => c.p.finishing || "—"],
    ["Cash discount", (c) => c.p.cash_discount || "—"],
    ["Maintenance", (c) => c.p.maintenance || "—"],
    ["Club fees", (c) => c.p.club_fees || "—"],
  ];

  return (
    <>
      <SyncPicks picks={projects.map((p) => ({ id: p.id, name: p.name }))} />
      <Link className="back" href="/dashboard"><Ic.back /> Back to results</Link>
      <p className="kick">Compare · {projects.length} projects</p>
      <h1>Side by side, <em>the best is easy to see.</em></h1>
      <div className="cmp-acts">
        <Link className="btn light" href="/dashboard"><Ic.plus /> Add a project</Link>
        <a className="btn gold" href="#send"><Ic.send /> Send this comparison</a>
      </div>
      {projects.length < ids.length && <p className="notice">Some projects are no longer in the market data and were left out.</p>}

      <div className="cmp-wrap">
        <table className="cmp">
          <thead>
            <tr>
              <td />
              {cols.map((c) => (
                <th scope="col" key={c.p.id}>
                  <Link href={`/dashboard/market/${c.p.id}`} className="cmp-img" tabIndex={-1} aria-hidden="true">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {c.site?.cover_image_url ? <img src={mediaUrl(c.site.cover_image_url)} alt="" /> : <span>{c.p.name[0]}</span>}
                  </Link>
                  <div className="cmp-name">
                    <div><Link href={`/dashboard/market/${c.p.id}`}>{c.p.name}</Link><small>{[c.p.developer, areaText(c.p)].filter(Boolean).join(" · ")}</small></div>
                    {cols.length > 2 && <Link className="sd-x" href={`/dashboard/compare?ids=${without(c.p.id)}`} aria-label={`Remove ${c.p.name}`}><Ic.close /></Link>}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, cell, hi]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                {cols.map((c, k) => <td key={c.p.id} className={hi?.(k) ? "best" : undefined}>{cell(c, k)}</td>)}
              </tr>
            ))}
            {fig.some((f) => f.comm != null) && (
              <tr className="cmp-comm">
                <th scope="row">Your commission</th>
                {fig.map((f, k) => <td key={k}>{f.comm != null ? `${f.comm}%` : "—"}</td>)}
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="help cmp-foot">Lowest price and easiest plan are highlighted. Quarterly payments are approximate, on the starting price, before maintenance and club fees. Commission is never shown on what the client receives.</p>

      <form id="send" className="pp-card cmp-send" action="/dashboard/compare/proposal" method="get" target="_blank">
        <input type="hidden" name="ids" value={projects.map((p) => p.id).join(",")} />
        <div>
          <h2>Send this comparison</h2>
          <p className="help">A PDF in the Dose layout, with your name and phone on every page. No commission.</p>
        </div>
        <label className="f">Prepared for (client name, optional)<input name="client" maxLength={80} autoComplete="off" /></label>
        <label className="check"><input type="checkbox" name="units" value="1" /> Add each project&rsquo;s unit price list</label>
        {me.phone ? <button className="btn gold" type="submit"><Ic.doc /> Make the PDF</button>
          : <p className="notice err">Add your mobile in <Link href="/dashboard/account">My account</Link> first; it is printed on every page.</p>}
      </form>
    </>
  );
}
