import Link from "next/link";
import { serverClient } from "@/lib/supabase/server";
import { requireMember } from "@/lib/auth";
import { fmtInt } from "@/lib/market/format";
import { followUpMessage, STATUSES, waNumber, type OfferItem } from "@/lib/offers";
import { OfferStatus } from "@/components/admin/OfferStatus";
import { Ic } from "@/components/admin/PortalIcons";

export const metadata = { title: "Offers sent · Dose Investment" };

function when(iso: string) {
  const d = new Date(iso);
  const day = (x: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(x);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit" }).format(d);
  if (day(d) === day(new Date())) return `Today, ${time}`;
  if (day(d) === day(new Date(Date.now() - 864e5))) return "Yesterday";
  const age = Date.now() - d.getTime();
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", ...(age < 6 * 864e5 ? { weekday: "short", day: "numeric", month: "short" } : { day: "numeric", month: "short" }) }).format(d);
}

// Offers sent (design: PortalOffers). A partner sees their own; admins see everyone's (?who=all).
export default async function Offers({ searchParams }: { searchParams: Promise<{ s?: string; who?: string }> }) {
  const sp = await searchParams;
  const me = await requireMember();
  const admin = me.role === "admin";
  const all = admin && sp.who === "all";
  const supa = await serverClient();
  let q = supa.from("offers").select("id, created_by, client_name, client_phone, language, channel, project_name, units, total, status, created_at").order("created_at", { ascending: false }).limit(300);
  if (!all) q = q.eq("created_by", me.id);
  const { data, error } = await q;
  const rows = (data ?? []) as any[];
  const names = new Map<string, string>();
  if (all) {
    const { data: ps } = await supa.from("profiles").select("id, full_name, email").in("id", [...new Set(rows.map((r) => r.created_by).filter(Boolean))]);
    for (const p of ps ?? []) names.set(p.id, p.full_name || p.email);
  }
  const month = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit" });
  const thisMonth = month.format(new Date());
  const stats = {
    month: rows.filter((r) => month.format(new Date(r.created_at)) === thisMonth).length,
    due: rows.filter((r) => r.status === "follow_up").length,
    visit: rows.filter((r) => r.status === "visit").length,
  };
  const filter = STATUSES.some(([k]) => k === sp.s) ? sp.s : null;
  const list = filter ? rows.filter((r) => r.status === filter) : rows;
  const qs = (o: Record<string, string | undefined>) => { const p = new URLSearchParams(); const m = { s: sp.s, who: sp.who, ...o }; for (const [k, v] of Object.entries(m)) if (v) p.set(k, v); const s = p.toString(); return s ? `?${s}` : ""; };
  const partner = (me.full_name || "").trim() || "Your advisor";

  return (
    <>
      <header className="fd-head">
        <div><p className="kick">Offers sent</p><h1>Every offer, <em>and who to call back.</em></h1></div>
        <Link className="btn gold" href="/dashboard"><Ic.search /> Find a project</Link>
      </header>
      <div className="of-stats">
        <div><span className="lbl">Sent this month</span><b>{stats.month}</b></div>
        <div className={stats.due ? "hot" : undefined}><span className="lbl">Follow up today</span><b>{stats.due}</b></div>
        <div><span className="lbl">Visits booked</span><b>{stats.visit}</b></div>
      </div>
      <div className="of-bar">
        <div className="fd-chips" role="group" aria-label="Status">
          <Link className="chip" href={`/dashboard/offers${qs({ s: undefined })}`} aria-current={!filter ? "true" : undefined}>All</Link>
          {STATUSES.map(([k, l]) => <Link key={k} className="chip" href={`/dashboard/offers${qs({ s: k })}`} aria-current={filter === k ? "true" : undefined}>{k === "waiting" ? "Waiting" : l}</Link>)}
        </div>
        {admin && (
          <nav className="seg" aria-label="Whose offers">
            <Link href={`/dashboard/offers${qs({ who: undefined })}`} aria-current={!all ? "page" : undefined}>Mine</Link>
            <Link href={`/dashboard/offers${qs({ who: "all" })}`} aria-current={all ? "page" : undefined}>Everyone</Link>
          </nav>
        )}
      </div>

      {error ? <p className="notice err">Offers couldn&rsquo;t be loaded. Refresh the page.</p> : list.length ? (
        <ul className="of-list">
          {list.map((r) => {
            const units = (r.units ?? []) as OfferItem[];
            const unitTxt = units.every((u) => !u.t) ? `${units.length} project${units.length === 1 ? "" : "s"}`
              : units.length <= 2 ? units.map((u) => u.t).join(" · ") : `${units.length} units`;
            const follow = `https://wa.me/${waNumber(r.client_phone || "")}?text=${encodeURIComponent(followUpMessage({ client: r.client_name, project: r.project_name, lang: r.language, partner }))}`;
            return (
              <li key={r.id}>
                <div className="of-who"><b>{r.client_name}</b><span>{when(r.created_at)} · by {r.channel === "pdf" ? "PDF" : "WhatsApp"}{all && names.get(r.created_by) ? ` · ${names.get(r.created_by)}` : ""}</span></div>
                <div className="of-what"><b>{r.project_name}</b><span>{unitTxt}</span></div>
                <div className="of-total">{r.total != null ? `EGP ${fmtInt(r.total)}` : ""}</div>
                <OfferStatus id={r.id} status={r.status} client={r.client_name} />
                <div className="of-acts">
                  <a className="btn light sm" href={follow} target="_blank" rel="noopener noreferrer"><Ic.chat /> Follow up</a>
                  <Link className="of-open" href={`/dashboard/offers/${r.id}/pdf`} aria-label={`Open the offer to ${r.client_name} as a PDF`} title="Open as PDF"><Ic.doc /></Link>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="fd-empty">{rows.length ? "No offers with this status." : <>No offers yet. Tick units or projects, press <b>Send to client</b>, and each offer you send is kept here.</>}</div>
      )}
      <p className="help of-note">Only you and the admins see your offers.</p>
    </>
  );
}
