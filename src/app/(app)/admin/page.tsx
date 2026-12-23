import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { allRows } from "@/lib/supabase/all-rows";
import { Flash } from "@/components/admin/Shell";
import { Ic } from "@/components/admin/PortalIcons";
import { fmtInt } from "@/lib/market/format";
import { when } from "@/lib/when";

export const metadata = { title: "Overview · Dose Investment" };

const DAY = 864e5;
const TABLES: Record<string, [string, string]> = {
  projects: ["project", "projects"], developers: ["developer", "developers"], project_units: ["unit type", "unit types"],
  project_payment_plans: ["payment plan", "payment plans"], project_private: ["partner-only detail", "partner-only details"],
  master_plans: ["master plan", "master plans"], areas: ["area", "areas"], news_items: ["news line", "news lines"],
  team_members: ["team member", "team members"], site_settings: ["site setting", "site settings"], leads: ["lead", "leads"],
};
const VERB: Record<string, string> = { insert: "added", update: "updated", delete: "removed" };
const ago = (iso: string) => {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / DAY);
  return d <= 0 ? "Today" : d === 1 ? "Yesterday" : `${d} days ago`;
};

type Act = { at: string; text: string; who: string; icon: keyof typeof Ic };

// Admin overview (design: AdminOverview): counts, prices by area, what needs attention, latest activity.
export default async function AdminHome({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const supa = await serverClient();
  const count = async (table: string, f?: (q: any) => any) => {
    let q = supa.from(table).select("*", { count: "exact", head: true });
    if (f) q = f(q);
    return (await q).count ?? 0;
  };
  const weekAgo = new Date(Date.now() - 7 * DAY).toISOString();
  const [projects, published, developers, withLogo, units, noPhoto, noPrice, plansOff, leadsWeek, { data: market }, { data: audit }, { data: imports }, { data: offers }] = await Promise.all([
    count("projects"), count("projects", (q) => q.eq("is_published", true)),
    count("developers"), count("developers", (q) => q.not("logo_url", "is", null).neq("logo_url", "")),
    count("market_units", (q) => q.gt("price_from", 0)),
    count("projects", (q) => q.eq("is_published", true).or("cover_image_url.is.null,cover_image_url.eq.")),
    count("projects", (q) => q.eq("is_published", true).or("price_from.is.null,price_from.eq.0")),
    count("master_plans", (q) => q.eq("is_published", false)),
    count("leads", (q) => q.gte("created_at", weekAgo)),
    allRows((a, b) => supa.from("market_projects").select("region, destination, updated_at").order("id").range(a, b)),
    supa.from("audit_log").select("user_email, action, table_name, created_at").order("created_at", { ascending: false }).limit(400),
    supa.from("market_imports").select("lists, units, added, updated, removed, user_email, created_at").order("created_at", { ascending: false }).limit(5),
    supa.from("offers").select("project_name, units, created_at, created_by").order("created_at", { ascending: false }).limit(5),
  ]);
  const noLogo = developers - withLogo;

  // Prices by area: one row per region, with its biggest districts and the newest upload.
  const regions = new Map<string, { n: number; at: string; d: Map<string, number> }>();
  for (const m of (market ?? []) as { region: string | null; destination: string | null; updated_at: string }[]) {
    const k = m.region || "Other";
    const r = regions.get(k) ?? { n: 0, at: m.updated_at, d: new Map() };
    r.n += 1;
    if (m.updated_at > r.at) r.at = m.updated_at;
    if (m.destination && m.destination !== k) r.d.set(m.destination, (r.d.get(m.destination) ?? 0) + 1);
    regions.set(k, r);
  }
  const areaRows = [...regions.entries()].sort((a, b) => b[1].n - a[1].n).map(([name, r]) => {
    const age = (Date.now() - new Date(r.at).getTime()) / DAY;
    return {
      name, n: r.n, at: r.at,
      d: [...r.d.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([x]) => x.replace(/\s*[؀-ۿ].*$/, "")).join(" · "),
      state: age < 7 ? ["ok", "Up to date"] : age < 14 ? ["soon", "Update soon"] : ["old", "Out of date"],
    };
  });

  // Latest activity: imports, offers and admin changes (changes made together are grouped).
  const acts: Act[] = [];
  for (const i of imports ?? []) acts.push({ at: i.created_at, icon: "upload", who: i.user_email ?? "", text: `Prices imported: ${fmtInt(i.updated)} projects updated, ${fmtInt(i.added)} new, ${fmtInt(i.units)} units` });
  for (const o of offers ?? []) {
    const n = Array.isArray(o.units) ? o.units.length : 0;
    acts.push({ at: o.created_at, icon: "send", who: "", text: `Offer sent to a client for ${o.project_name}${n > 1 ? ` (${n} units)` : ""}` });
  }
  const groups: { first: any; n: number }[] = [];
  for (const a of (audit ?? []) as any[]) {
    const last = groups[groups.length - 1];
    if (last && last.first.table_name === a.table_name && last.first.action === a.action && last.first.user_email === a.user_email
      && new Date(last.first.created_at).getTime() - new Date(a.created_at).getTime() < 30 * 60e3) { last.n += 1; continue; }
    groups.push({ first: a, n: 1 });
    if (groups.length > 12) break;
  }
  for (const { first: a, n } of groups.slice(0, 12)) {
    const [one, many] = TABLES[a.table_name] ?? [a.table_name.replace(/_/g, " "), a.table_name.replace(/_/g, " ")];
    if (a.table_name === "leads" && a.action === "insert") {
      acts.push({ at: a.created_at, icon: "mail", who: "", text: n > 1 ? `${n} new leads from the website` : "New lead from the website" });
      continue;
    }
    const what = n > 1 ? `${fmtInt(n)} ${many}` : `${/^[aeiou]/i.test(one) ? "An" : "A"} ${one}`;
    acts.push({ at: a.created_at, icon: a.table_name === "master_plans" ? "layers" : a.table_name === "developers" ? "building" : "doc", who: a.user_email ?? "", text: `${what} ${VERB[a.action] ?? a.action}` });
  }
  acts.sort((a, b) => b.at.localeCompare(a.at));

  const attention = [
    [noPhoto, noPhoto === 1 ? "published project has no photos yet" : "published projects have no photos yet", "/admin/projects?need=photos"],
    [noPrice, noPrice === 1 ? "project has no starting price" : "projects have no starting price", "/admin/projects?need=price"],
    [plansOff, plansOff === 1 ? "master plan not published yet" : "master plans not published yet", "/admin/master-plans"],
    [noLogo, noLogo === 1 ? "developer without a logo" : "developers without a logo", "/admin/developers?need=logo"],
  ].filter(([n]) => (n as number) > 0) as [number, string, string][];
  const today = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", weekday: "long", day: "numeric", month: "long" }).format(new Date());

  return (
    <>
      <Flash sp={sp} />
      <header className="fd-head">
        <div><p className="kick">Admin · {today}</p><h1>Everything in <em>good order.</em></h1></div>
        <div className="actions" style={{ paddingTop: 0 }}>
          <a className="btn light" href="/en" target="_blank" rel="noreferrer"><Ic.globe /> View website</a>
          <Link className="btn gold" href="/admin/market-import"><Ic.upload /> Upload prices</Link>
        </div>
      </header>

      <div className="ad-stats">
        <Link href="/admin/projects"><span className="lbl">Projects</span><b>{fmtInt(projects)}</b><small>{fmtInt(published)} published · {fmtInt(projects - published)} {projects - published === 1 ? "draft" : "drafts"}</small></Link>
        <Link href="/admin/developers"><span className="lbl">Developers</span><b>{fmtInt(developers)}</b><small>{fmtInt(withLogo)} with a logo</small></Link>
        <Link href="/admin/market-import"><span className="lbl">Units with prices</span><b>{fmtInt(units)}</b><small>In {fmtInt(market?.length ?? 0)} {market?.length === 1 ? "project" : "projects"} partners can search</small></Link>
        <Link href="/admin/leads" className="dark"><span className="lbl">New leads this week</span><b>{fmtInt(leadsWeek)}</b><small>From the website pop-up and forms</small></Link>
      </div>

      <div className="ov-grid">
        <div className="ov-main">
          <section className="ov-card" aria-labelledby="ov-areas">
            <div className="ov-head"><h2 id="ov-areas">Prices by area</h2><span className="help">Your team sees prices from the last upload</span></div>
            {areaRows.length ? (
              <div className="scroll">
                <table className="ov-table">
                  <thead><tr><th>Area</th><th>Projects</th><th>Last upload</th><th>Status</th><th><span className="sr-only">Upload</span></th></tr></thead>
                  <tbody>
                    {areaRows.map((r) => (
                      <tr key={r.name}>
                        <td><b>{r.name}</b>{r.d && <small>{r.d}</small>}</td>
                        <td>{fmtInt(r.n)}</td>
                        <td className="nowrap">{r.state[0] === "ok" ? when(r.at) : ago(r.at)}</td>
                        <td className="nowrap"><span className={`ov-dot ov-${r.state[0]}`} aria-hidden="true" />{r.state[1]}</td>
                        <td className="end"><Link className="btn light sm" href="/admin/market-import" aria-label={`Upload prices for ${r.name}`}><Ic.upload /> Upload</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="ov-empty">No prices yet. <Link href="/admin/market-import">Upload the first price sheet</Link>.</p>}
          </section>

          <div className="ov-quick">
            <Link href="/admin/market-import"><span className="ov-ic"><Ic.upload /></span><span><b>Upload a price sheet</b><small>Excel from the developer or your team</small></span></Link>
            <Link href="/admin/projects/new"><span className="ov-ic"><Ic.plus /></span><span><b>Add a project</b><small>Name, area and price is enough to start</small></span></Link>
            <Link href="/admin/master-plans"><span className="ov-ic"><Ic.layers /></span><span><b>Place a master plan</b><small>Line it up on the satellite map</small></span></Link>
          </div>
        </div>

        <div className="ov-side">
          <section className="ov-card ov-pad" aria-labelledby="ov-att">
            <h2 id="ov-att" className="lbl">Needs attention</h2>
            {attention.length ? (
              <ul className="ov-att">
                {attention.map(([n, text, href]) => (
                  <li key={href}><Link href={href}><b>{fmtInt(n)}</b><span>{text}</span><Ic.arrow /></Link></li>
                ))}
              </ul>
            ) : <p className="help">Nothing needs attention. Every project has photos and a price.</p>}
          </section>

          <section className="ov-card ov-pad" aria-labelledby="ov-act">
            <h2 id="ov-act" className="lbl">Latest activity</h2>
            {acts.length ? (
              <ul className="ov-act">
                {acts.slice(0, 6).map((a, i) => {
                  const I = Ic[a.icon];
                  return (
                    <li key={i}>
                      <span className="ov-ic sm"><I /></span>
                      <span><span className="ov-act-t">{a.text}</span><small>{[a.who.split("@")[0], when(a.at)].filter(Boolean).join(" · ")}</small></span>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="help">Nothing yet.</p>}
            <Link className="btn link ov-all" href="/admin/activity">See the full activity log</Link>
          </section>
        </div>
      </div>
    </>
  );
}
