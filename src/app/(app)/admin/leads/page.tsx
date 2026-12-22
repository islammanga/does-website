import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { Flash } from "@/components/admin/Shell";
import { Ic } from "@/components/admin/PortalIcons";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { updateLead } from "@/lib/admin/lead-actions";
import { LEAD_STATUSES, isLeadStatus, leadBudget, leadFrom, leadPay, leadStatusLabel, leadTimeline, leadWants } from "@/lib/admin/leads";
import { waNumber } from "@/lib/offers";
import { slot, when } from "@/lib/when";

export const metadata = { title: "Leads · Dose Investment" };

const COLS = "id, name, phone, email, message, unit_type, best_time, source_page, status, created_at, updated_at, method, budget, timeline, pay_by, slot_at, assigned_to, notes, project:projects(id, name_en, slug)";
const clean = (s: string) => s.replace(/[%,()*\\]/g, " ").trim().slice(0, 80);

// Leads inbox (design: AdminLeads): stats, status chips, the list, and the chosen lead in a side panel.
export default async function Leads({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const supa = await serverClient();
  const filter = isLeadStatus(sp.s) ? sp.s : null;
  const term = clean(sp.q ?? "");

  let q = supa.from("leads").select(COLS).order("created_at", { ascending: false }).limit(300);
  if (filter) q = q.eq("status", filter);
  if (term) q = q.or(["name", "phone", "email"].map((c) => `${c}.ilike.%${term}%`).join(","));
  const monthStart = new Date(Date.now() - 31 * 864e5).toISOString();
  const [{ data, error }, { data: all }, { data: team }] = await Promise.all([
    q,
    supa.from("leads").select("status, method, created_at, updated_at").gte("updated_at", monthStart).limit(2000),
    supa.from("profiles").select("id, full_name, email").eq("is_active", true).order("full_name"),
  ]);
  const { count: openNew } = await supa.from("leads").select("id", { count: "exact", head: true }).eq("status", "new");
  const { count: openBooked } = await supa.from("leads").select("id", { count: "exact", head: true }).eq("status", "booked");
  const { count: priceLists } = await supa.from("leads").select("id", { count: "exact", head: true }).eq("method", "pricelist").in("status", ["new", "booked", "contacted"]);

  const rows = (data ?? []) as any[];
  const month = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit" });
  const thisMonth = month.format(new Date());
  const recent = (all ?? []) as { status: string; method: string | null; created_at: string; updated_at: string }[];
  const week = recent.filter((l) => Date.now() - new Date(l.created_at).getTime() < 7 * 864e5).length;
  const sales = recent.filter((l) => l.status === "sale" && month.format(new Date(l.updated_at)) === thisMonth).length;

  let lead = sp.id ? rows.find((r) => r.id === sp.id) : null;
  if (sp.id && !lead && /^[0-9a-f-]{36}$/i.test(sp.id)) lead = (await supa.from("leads").select(COLS).eq("id", sp.id).maybeSingle()).data;

  const qs = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ s: sp.s, q: sp.q, id: sp.id, ...o })) if (v) p.set(k, v);
    const s = p.toString();
    return `/admin/leads${s ? `?${s}` : ""}`;
  };
  const people = (team ?? []).map((p) => ({ id: p.id as string, name: (p.full_name || p.email) as string }));
  const nameOf = (id?: string | null) => people.find((p) => p.id === id)?.name ?? "";

  return (
    <>
      <header className="fd-head">
        <div>
          <p className="kick">Admin · Leads</p>
          <h1>Leads <span className="ld-week">· this week {week}</span></h1>
        </div>
        <a className="btn light" href="#export"><Ic.download /> Export to Excel</a>
      </header>
      <Flash sp={sp} />

      <div className="ad-stats">
        <Link href={qs({ s: "new", id: undefined })} className={openNew ? "hot" : undefined}>
          <span className="lbl">New · not called yet</span><b>{openNew ?? 0}</b><small>Call within the hour, as the site promises</small>
        </Link>
        <Link href={qs({ s: "booked", id: undefined })}><span className="lbl">Calls booked</span><b>{openBooked ?? 0}</b><small>From the booking pop-up</small></Link>
        <div><span className="lbl">Price lists sent</span><b>{priceLists ?? 0}</b><small>Waiting for a follow-up</small></div>
        <Link href={qs({ s: "sale", id: undefined })}><span className="lbl">Closed this month</span><b>{sales}</b><small>Marked as a sale</small></Link>
      </div>

      <div className="of-bar">
        <div className="fd-chips" role="group" aria-label="Status">
          <Link className="chip" href={qs({ s: undefined, id: undefined })} aria-current={!filter ? "true" : undefined}>All</Link>
          {LEAD_STATUSES.map(([k, l]) => <Link key={k} className="chip" href={qs({ s: k, id: undefined })} aria-current={filter === k ? "true" : undefined}>{l}</Link>)}
        </div>
        <form className="ld-search" role="search" action="/admin/leads">
          {filter && <input type="hidden" name="s" value={filter} />}
          <label className="sr-only" htmlFor="ld-q">Search leads</label>
          <Ic.search />
          <input id="ld-q" type="search" name="q" defaultValue={sp.q ?? ""} placeholder="Name, phone or email" />
        </form>
      </div>

      <div className={`ld-wrap${lead ? " has-panel" : ""}`}>
        <div className="ld-list">
          {error ? <p className="notice err">Leads couldn&rsquo;t be loaded. Refresh the page.</p> : rows.length ? (
            <table className="ld-table">
              <thead><tr><th>Received</th><th>Client</th><th className="ld-opt">Wants</th><th>Project</th><th className="ld-opt ld-from">From</th><th>Status</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} aria-current={lead?.id === r.id ? "true" : undefined}>
                    <td className="ld-when">{when(r.created_at)}</td>
                    <td>
                      <Link className="ld-open" href={`${qs({ id: r.id })}#lead`}>{r.name}</Link>
                      <span className="ld-phone" dir="ltr">{r.phone}</span>
                    </td>
                    <td className="ld-opt">{leadWants(r)}</td>
                    <td className="ld-proj">{r.project?.name_en ?? <span className="ld-none">Not sure yet</span>}</td>
                    <td className="ld-opt ld-from">{leadFrom(r)}</td>
                    <td><span className={`lst lst-${r.status}`}>{leadStatusLabel(r.status)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="fd-empty">{filter || term ? <>No leads match. <Link href="/admin/leads">Show all</Link></> : "No leads yet. They arrive here from every form on the website."}</div>
          )}
        </div>

        {lead && (
          <aside className="ld-panel" id="lead" aria-label={`Lead from ${lead.name}`}>
            <div className="ld-ph">
              <p className="kick">{when(lead.created_at)}</p>
              <span className={`lst lst-${lead.status}`}>{leadStatusLabel(lead.status)}</span>
            </div>
            <h2>{lead.name}</h2>
            <div className="ld-acts">
              <a className="btn gold" href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`}><Ic.phone /> Call</a>
              <a className="btn light" href={`https://wa.me/${waNumber(lead.phone)}`} target="_blank" rel="noopener noreferrer"><Ic.chat /> WhatsApp</a>
            </div>
            <dl className="ld-dl">
              <dt>Phone</dt><dd dir="ltr">{lead.phone}</dd>
              {lead.email && <><dt>Email</dt><dd><a href={`mailto:${lead.email}`}>{lead.email}</a></dd></>}
              <dt>Wants</dt><dd>{leadWants(lead)}</dd>
              <dt>Project</dt><dd>{lead.project ? <Link href={`/admin/projects/${lead.project.id}`}>{lead.project.name_en}</Link> : "Not sure yet"}</dd>
              {lead.unit_type && <><dt>Unit type</dt><dd>{lead.unit_type}</dd></>}
              {lead.budget && <><dt>Budget</dt><dd>{leadBudget(lead.budget)}</dd></>}
              {lead.timeline && <><dt>Buying</dt><dd>{leadTimeline(lead.timeline)}</dd></>}
              {(lead.slot_at || lead.best_time) && <><dt>When</dt><dd>{lead.slot_at ? slot(lead.slot_at) : lead.best_time}</dd></>}
              {lead.pay_by && <><dt>Pays by</dt><dd>{leadPay(lead.pay_by)}</dd></>}
              <dt>Sent from</dt><dd>{lead.source_page ? <a href={lead.source_page} target="_blank" rel="noreferrer">{leadFrom(lead)}</a> : leadFrom(lead)}</dd>
            </dl>
            {lead.message && !lead.method && <p className="ld-msg" dir="auto">{lead.message}</p>}

            <form action={updateLead.bind(null, lead.id, qs({}))} className="ld-form" key={`${lead.id}-${lead.updated_at}`}>
              <fieldset>
                <legend className="lbl">Status</legend>
                <div className="ld-st">
                  {LEAD_STATUSES.map(([k, l]) => (
                    <label key={k} className="chip pick-chip"><input type="radio" name="status" value={k} defaultChecked={lead.status === k} />{l}</label>
                  ))}
                </div>
              </fieldset>
              <label className="f">Assigned to
                <select name="assigned_to" defaultValue={lead.assigned_to ?? ""}>
                  <option value="">Nobody yet</option>
                  {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  {lead.assigned_to && !nameOf(lead.assigned_to) && <option value={lead.assigned_to}>A former team member</option>}
                </select>
              </label>
              <label className="f">Notes
                <textarea name="notes" defaultValue={lead.notes ?? ""} maxLength={4000} placeholder="e.g. Called, wants a site visit on Saturday" />
              </label>
              <div className="ld-save">
                <SubmitButton label="Save" pendingLabel="Saving…" />
                <Link className="btn link" href={qs({ id: undefined })}>Close</Link>
                <Link className="btn link ld-more" href={`/admin/leads/${lead.id}`}>Full record</Link>
              </div>
            </form>
          </aside>
        )}
      </div>

      <LeadsExport />
    </>
  );
}

function LeadsExport() {
  const today = new Date().toISOString().slice(0, 10);
  const monthAgo = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  return (
    <section className="ld-export" id="export" aria-labelledby="export-h">
      <h2 id="export-h">Export to Excel</h2>
      <form className="card ld-exf" action="/admin/leads-export" method="get">
        <label className="f">From<input type="date" name="from" defaultValue={monthAgo} max={today} /></label>
        <label className="f">To<input type="date" name="to" defaultValue={today} max={today} /></label>
        <label className="f">Status
          <select name="status" defaultValue="">
            <option value="">Any</option>
            {LEAD_STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <button className="btn" type="submit"><Ic.download /> Download</button>
      </form>
      <p className="help">A CSV file that opens in Excel or Google Sheets. Dates are in Cairo time.</p>
    </section>
  );
}
