import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { serverClient } from "@/lib/supabase/server";
import { requireMember } from "@/lib/auth";
import { getSettings, mediaUrl } from "@/lib/data";
import { instalments, money, type OfferItem } from "@/lib/offers";
import { planLong } from "@/lib/market/plan";
import { PrintButton } from "@/components/admin/PrintButton";
import { initials } from "@/components/admin/Shell";
import { Ic } from "@/components/admin/PortalIcons";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const longDate = (d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", day: "numeric", month: "long", year: "numeric" }).format(d);

async function load(id: string) {
  if (!UUID.test(id)) return null;
  const supa = await serverClient();
  const { data } = await supa.from("offers").select("*").eq("id", id).maybeSingle();
  return data;
}

// The browser uses the title as the PDF's file name.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const o = await load((await params).id);
  const day = o ? new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date(o.created_at)) : "";
  return { title: o ? `Dose Investment - ${o.client_name} - ${o.project_name} - ${day}` : "Offer", robots: { index: false } };
}

// The A4 offer (design: PortalOffer). Prices as saved when the offer was sent. No commission.
export default async function OfferPdf({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ print?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  await requireMember();
  const o = await load(id);
  if (!o) notFound();
  const supa = await serverClient();
  const items = (o.units ?? []) as OfferItem[];
  const pids = [...new Set(items.map((i) => i.pid))];
  const [{ data: author }, { data: mps }, settings] = await Promise.all([
    o.created_by ? supa.from("profiles").select("full_name, email, phone").eq("id", o.created_by).maybeSingle() : Promise.resolve({ data: null }),
    supa.from("market_projects").select("id, site:projects(cover_image_url)").in("id", pids),
    getSettings(),
  ]);
  const cover = new Map((mps ?? []).map((m: any) => [m.id, (Array.isArray(m.site) ? m.site[0] : m.site)?.cover_image_url as string | undefined]));
  const groups = pids.map((pid) => items.filter((i) => i.pid === pid));
  const sent = new Date(o.created_at);
  const whole = items.every((i) => !i.t);
  const who = author ?? { full_name: "", email: "", phone: "" };
  const intro = whole
    ? `${groups.length === 1 ? "A project" : `${groups.length} projects`} I chose for your budget and timing, with prices from the developers' latest sheets.`
    : `${items.length === 1 ? "A unit" : `${items.length} units`} I chose for you${groups.length === 1 ? ` at ${groups[0][0].p}` : ""}, with the exact prices and payment plan from the developer's sheet.`;

  return (
    <>
      <style>{"@page { size: A4; margin: 0; }"}</style>
      <div className="ofp-tools no-print">
        <Link className="back" href="/dashboard/offers"><Ic.back /> Offers sent</Link>
        <PrintButton auto={sp.print === "1"} label="Download PDF" />
        <p className="help">In the window that opens, choose <b>Save as PDF</b>, then <b>Save</b>. On a phone: <b>Share</b>, then <b>Print</b>.</p>
      </div>

      <article className="ofp">
        <header className="ofp-head">
          <div className="ofp-row">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/dose-logo-gold.svg" alt="Dose Investment" width={88} height={34} />
            <span>A private selection · {longDate(sent)}</span>
          </div>
          <p className="ofp-k">Prepared for</p>
          <h1>{o.client_name}</h1>
          <p className="ofp-intro">{intro}</p>
        </header>

        <div className="ofp-body">
          {groups.map((g) => {
            const h = g[0];
            const plan = h.plans?.[0] ?? null;
            const img = cover.get(h.pid);
            const units = g.filter((u) => u.t);
            return (
              <section key={h.pid} className="ofp-proj">
                <div className="ofp-top">
                  <div className="ofp-img">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {img ? <img src={mediaUrl(img)} alt="" /> : <span>{h.p[0]}</span>}
                  </div>
                  <div>
                    <span className={`tag ${h.ready ? "tag-dark" : ""}`}>{h.ready ? "Ready to move" : "Off-plan"}</span>
                    <h2>{h.p}</h2>
                    <p className="ofp-by">{[h.dev && `By ${h.dev}`, h.w].filter(Boolean).join(" · ")}</p>
                    <dl className="ofp-facts">
                      <div><dt>Delivery</dt><dd>{h.dl || "—"}</dd></div>
                      {plan?.down != null && <div><dt>Down payment</dt><dd>{plan.down >= 100 ? "Cash" : `${plan.down}%`}</dd></div>}
                      {plan?.years != null && plan.years >= 1 && <div><dt>Instalments</dt><dd>{plan.years} years</dd></div>}
                      {!units.length && <div><dt>From</dt><dd>{money(h.pr, "en")}</dd></div>}
                    </dl>
                  </div>
                </div>

                {units.length > 0 && (
                  <>
                    <p className="ofp-k2">The units</p>
                    <table className="ofp-table">
                      <thead><tr><th scope="col">Unit</th><th scope="col">Phase</th><th scope="col">Beds</th><th scope="col">Size</th><th scope="col" className="r">Price</th></tr></thead>
                      <tbody>{units.map((u, k) => (
                        <tr key={k}><td><b>{u.t}</b></td><td>{u.ph || "—"}</td><td>{u.b == null ? "—" : u.b === 0 ? "Studio" : u.b}</td><td>{u.s}</td><td className="r ofp-price">{money(u.pr, "en")}</td></tr>
                      ))}</tbody>
                    </table>
                  </>
                )}

                {plan && plan.down != null && plan.down < 100 && (
                  <div className="ofp-plan">
                    <div className="ofp-plan-h"><b>{planLong(plan)}</b>{plan.years != null && plan.years >= 1 && <span>{Math.round(plan.years * 4)} quarterly instalments</span>}</div>
                    <table>
                      <thead><tr><th scope="col">{units.length ? "Unit" : "Starting price"}</th><th scope="col">Down payment</th><th scope="col">Every quarter</th></tr></thead>
                      <tbody>{(units.length ? units : [h]).map((u, k) => {
                        const r = instalments(u.pr, plan);
                        return <tr key={k}><td>{u.t || money(u.pr, "en")}</td><td>{r ? money(r.down, "en") : "—"}</td><td className="acc">{r?.quarterly != null ? money(r.quarterly, "en") : "—"}</td></tr>;
                      })}</tbody>
                    </table>
                    <p>Before maintenance and club fees{plan.extra ? `, and before ${plan.extra}% in other payments set by the plan` : ""}.{h.cash ? ` Cash discount: ${h.cash}.` : " Ask about the cash discount."}</p>
                  </div>
                )}
              </section>
            );
          })}

          <div className="ofp-two">
            {o.note && <div><p className="ofp-k2">Why I chose them</p><p>{o.note}</p></div>}
            <div><p className="ofp-k2">Next step</p><p>A 30-minute site visit this week. Reply on WhatsApp and I&rsquo;ll arrange it and hold the units until then where the developer allows.</p></div>
          </div>

          <footer className="ofp-foot">
            <span className="ofp-av" aria-hidden="true">{initials(who)}</span>
            <div className="ofp-me"><b>{who.full_name || who.email}</b><span>Your advisor{who.phone ? <> · <span dir="ltr">{who.phone}</span></> : null}</span></div>
            <p>Prices as of {longDate(sent)}, subject to availability and change.<br />Dose Investment{settings.commercial_reg_no ? ` · Commercial reg. no. ${settings.commercial_reg_no}` : ""}</p>
          </footer>
        </div>
      </article>
    </>
  );
}
