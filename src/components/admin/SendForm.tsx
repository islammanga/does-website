"use client";
// Send to client (design: PortalSend): 1 what you're sending · 2 who it's for · 3 how to send it,
// with the client's message written live on the right. Sending saves the offer to Offers sent.
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { mainOption, planLong, planShort, type PlanOption } from "@/lib/market/plan";
import { money, offerMessage, offerTotal, waNumber, type Lang, type OfferItem } from "@/lib/offers";
import { saveOffer } from "@/lib/actions/offers";
import { Ic } from "./PortalIcons";

const dedupe = (opts: PlanOption[]) => [...new Map(opts.map((o) => [planLong(o) + (o.extra ? `+${o.extra}` : ""), o])).values()];
const cashOption = (cash: string): PlanOption => {
  const d = cash.match(/(\d+(?:\.\d+)?)\s*%/);
  return { text: cash ? `Cash (${cash})` : "Cash", down: 100, years: null, extra: 0, discount: d ? Number(d[1]) : 0, increase: 0 };
};

export function SendForm({ items: initial, partner }: { items: OfferItem[]; partner: { name: string; phone: string } }) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [client, setClient] = useState("");
  const [phone, setPhone] = useState("");
  const [lang, setLang] = useState<Lang>("en");
  const [planKey, setPlanKey] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [method, setMethod] = useState<"wa" | "pdf">("wa");
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const projects = useMemo(() => [...new Set(items.map((i) => i.pid))], [items]);
  const single = projects.length === 1;
  // One project: the partner picks the plan to show. Several: each project's main plan.
  const options = useMemo(() => {
    if (!single || !items.length) return [];
    const opts = dedupe(items.flatMap((i) => i.plans)).filter((o) => o.down != null);
    const main = mainOption(opts);
    const sorted = main ? [main, ...opts.filter((o) => o !== main)] : opts;
    const list = sorted.slice(0, 4);
    if (!list.some((o) => o.down != null && o.down >= 100)) list.push(cashOption(items[0].cash));
    return list;
  }, [items, single]);
  const plan = single ? options[planKey ?? 0] ?? null : null;
  const mainPlans = useMemo(() => Object.fromEntries(projects.map((pid) => [pid, mainOption(items.filter((i) => i.pid === pid).flatMap((i) => i.plans))])), [items, projects]);
  const msg = offerMessage({ items, client, lang, plan, note, partner: partner.name, mainPlans });
  const total = offerTotal(items);

  const sendItems = () => items.map((i) => ({ ...i, plans: [single ? plan : mainPlans[i.pid]].filter(Boolean) }));
  const payload = (channel: "whatsapp" | "pdf") => ({
    client, phone, lang, channel, note, items: sendItems(),
    plan: single ? planLong(plan) : projects.map((pid) => `${items.find((i) => i.pid === pid)!.p}: ${planLong(mainPlans[pid])}`).join(" · "),
  });
  const check = () => {
    if (!items.length) { setError("Add at least one unit or project."); return false; }
    if (!client.trim()) { setError("Write the client's name first."); document.getElementById("sd-client")?.focus(); return false; }
    setError("");
    return true;
  };
  const wa = `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(msg)}`;

  return (
    <div className="sd">
      <div className="sd-steps">
        <section className="pp-card sd-step" aria-labelledby="s1">
          <div className="sd-step-h"><span className="sd-num" aria-hidden="true">1</span><h2 id="s1">What you&rsquo;re sending</h2>
            <small>{items.length} {items.every((i) => !i.t) ? `project${items.length === 1 ? "" : "s"}` : `unit${items.length === 1 ? "" : "s"}`}</small></div>
          <ul className="sd-items">
            {items.map((i, k) => (
              <li key={`${i.pid}-${k}`}>
                <div>
                  <b>{i.p}{i.t ? ` · ${i.t}` : ""}</b>
                  <span>{i.t ? [i.ph, i.b == null ? "" : i.b === 0 ? "Studio" : `${i.b} bed${i.b === 1 ? "" : "s"}`, i.s].filter(Boolean).join(" · ") : [i.dev, i.w, i.s].filter(Boolean).join(" · ")}</span>
                </div>
                <span className="sd-price">{i.t ? "" : "from "}{money(i.pr, "en")}</span>
                <button type="button" className="sd-x" aria-label={`Remove ${i.p}${i.t ? ` ${i.t}` : ""}`} onClick={() => { setItems(items.filter((_, x) => x !== k)); setSaved(null); }}><Ic.close /></button>
              </li>
            ))}
          </ul>
          <Link className="pj-link" href="/dashboard"><Ic.plus /> Add units from another project</Link>
        </section>

        <section className="pp-card sd-step" aria-labelledby="s2">
          <div className="sd-step-h"><span className="sd-num" aria-hidden="true">2</span><h2 id="s2">Who it&rsquo;s for</h2></div>
          <div className="sd-fields">
            <label className="f">Client name<input id="sd-client" value={client} onChange={(e) => { setClient(e.currentTarget.value); setSaved(null); }} maxLength={120} autoComplete="off" placeholder="e.g. Mr. Ahmed Hassan" aria-invalid={error.startsWith("Write") || undefined} /></label>
            <label className="f">WhatsApp number<input value={phone} onChange={(e) => setPhone(e.currentTarget.value)} type="tel" dir="ltr" maxLength={40} autoComplete="off" placeholder="+20 1xx xxx xxxx" /></label>
            <div className="f-grp">
              <p className="lbl" id="sd-lang">Language</p>
              <div className="sd-chips" role="group" aria-labelledby="sd-lang">
                <button type="button" className="chip" aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
                <button type="button" className="chip" aria-pressed={lang === "ar"} onClick={() => setLang("ar")} lang="ar">العربية</button>
              </div>
            </div>
            {single && options.length > 0 && (
              <div className="f-grp">
                <p className="lbl" id="sd-plan">Payment plan to show</p>
                <div className="sd-chips" role="group" aria-labelledby="sd-plan">
                  {options.map((o, k) => <button key={k} type="button" className="chip" aria-pressed={(planKey ?? 0) === k} onClick={() => setPlanKey(k)} title={o.text}>{planShort(o)}{o.discount && o.down !== 100 ? ` · ${o.discount}% off` : ""}</button>)}
                </div>
              </div>
            )}
            <label className="f sd-wide">A personal line (optional)<textarea value={note} onChange={(e) => setNote(e.currentTarget.value)} maxLength={600} rows={3} placeholder="e.g. Both face the park, as you asked." /></label>
          </div>
        </section>

        <section className="pp-card sd-step" aria-labelledby="s3">
          <div className="sd-step-h"><span className="sd-num" aria-hidden="true">3</span><h2 id="s3">How to send it</h2></div>
          <div className="sd-how" role="radiogroup" aria-labelledby="s3">
            <button type="button" role="radio" aria-checked={method === "wa"} onClick={() => setMethod("wa")}>
              <Ic.chat /><span><b>WhatsApp message</b>A short, ready-written message. Fastest for a first reply.</span>
            </button>
            <button type="button" role="radio" aria-checked={method === "pdf"} onClick={() => setMethod("pdf")}>
              <Ic.doc /><span><b>PDF offer</b>A branded page with the units, the plan and your contact.</span>
            </button>
          </div>
        </section>
      </div>

      <aside className="sd-prev" aria-label="Preview">
        <p className="lbl">Preview · what your client will see</p>
        {method === "wa" ? (
          <div className="sd-chat">
            <p className="sd-day">Today</p>
            <div className="sd-bubble" dir={lang === "ar" ? "rtl" : "ltr"} lang={lang}>{msg}</div>
          </div>
        ) : (
          <div className="sd-pdf">
            <div className="sd-pdf-top">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/dose-logo-gold.svg" alt="" width={62} height={24} />
              <small>A private selection</small>
              <p className="lbl acc">Prepared for</p>
              <p className="sd-pdf-name">{client.trim() || "Your client"}</p>
            </div>
            <ul>
              {items.map((i, k) => <li key={k}><span>{i.p}{i.t ? ` · ${i.t}` : ""}</span><b>{money(i.pr, "en")}</b></li>)}
            </ul>
            <p className="sd-pdf-plan">{single ? planLong(plan) : "Each project's main payment plan"}</p>
            <p className="sd-pdf-foot">{partner.name || "Your name"} · {partner.phone || <Link href="/dashboard/account">add your mobile in My account</Link>}</p>
            {lang === "ar" && <p className="help">The PDF is in English. Send the WhatsApp message for Arabic.</p>}
          </div>
        )}
        {total != null && <p className="sd-total">Total {money(total, "en")}</p>}
        {error && <p className="notice err" role="alert">{error}</p>}
        {saved && <p className="notice" role="status">Saved to <Link href="/dashboard/offers">Offers sent</Link>.</p>}
        <div className="sd-acts">
          {method === "wa" ? (
            <>
              <a className="btn gold" href={wa} target="_blank" rel="noopener noreferrer" aria-disabled={pending || undefined}
                onClick={(e) => {
                  if (!check()) { e.preventDefault(); return; }
                  if (saved) return; // already saved: just open WhatsApp again
                  start(async () => {
                    const r = await saveOffer(payload("whatsapp")).catch(() => ({ ok: false, error: "The offer couldn't be saved." } as const));
                    if (r.ok && "id" in r) setSaved(r.id!); else setError(("error" in r && r.error) || "The offer couldn't be saved.");
                  });
                }}>
                <Ic.chat /> Open in WhatsApp
              </a>
              <button type="button" className="btn light" onClick={async () => { try { await navigator.clipboard.writeText(msg); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { setError("Copying isn't allowed here. Select the message and copy it."); } }}>
                <Ic.copy /> {copied ? "Copied" : "Copy"}
              </button>
            </>
          ) : (
            <button type="button" className="btn gold" disabled={pending}
              onClick={() => {
                if (!check()) return;
                start(async () => {
                  const r = await saveOffer(payload("pdf")).catch(() => ({ ok: false, error: "The offer couldn't be saved." } as const));
                  if (r.ok && "id" in r && r.id) router.push(`/dashboard/offers/${r.id}/pdf?print=1`);
                  else setError(("error" in r && r.error) || "The offer couldn't be saved.");
                });
              }}>
              {pending ? <><span className="spinner" aria-hidden="true" /> Saving…</> : <><Ic.doc /> Make the PDF</>}
            </button>
          )}
        </div>
        <p className="help">Commission is never shown on anything your client receives.</p>
      </aside>
    </div>
  );
}
