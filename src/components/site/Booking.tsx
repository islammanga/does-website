"use client";
// The booking pop-up (design/HANDOFF.md §5): how to talk → budget and timing → a time → name and
// mobile → done. One copy lives in the site layout. Any link with `data-book` opens it instead of
// going to its href (the contact page, which still works without JavaScript). A link can name a
// project with data-book-project (its id) and data-book-name.
// A native <dialog>: Esc closes it, focus stays inside, and focus goes back to the button after.
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { dict, digits, fill, type Locale } from "@/lib/i18n";
import { BUDGETS, METHODS, PAYS, TIMELINES, TIMES, bookingText } from "@/lib/booking";
import { LeadForm } from "./LeadForm";
import { CheckCircleIcon, PhoneIcon, WhatsAppIcon } from "./Icons";
import { telHref } from "@/lib/phone";

type Method = (typeof METHODS)[number];
type St = { step: number; method?: Method; budget?: string; timeline?: string; pay?: string; day?: string; time?: string };
const ICONS: Record<Method, string> = { call: "☏", meet: "◇", video: "▷", site: "⌂", wa: "✆" };

/** The next six days in Cairo, Fridays left out (the office is closed). */
function nextDays(locale: Locale) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const [y, m, d] = today.split("-").map(Number);
  const loc = locale === "ar" ? "ar-EG" : "en-GB";
  const f = (dt: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(loc, { timeZone: "UTC", ...o }).format(dt);
  const out: { iso: string; dow: string; num: string; text: string }[] = [];
  for (let i = 1; out.length < 6; i++) {
    const dt = new Date(Date.UTC(y, m - 1, d + i));
    if (dt.getUTCDay() === 5) continue;
    out.push({
      iso: dt.toISOString().slice(0, 10),
      dow: f(dt, { weekday: locale === "ar" ? "long" : "short" }),
      num: f(dt, { day: "numeric" }),
      text: f(dt, { weekday: locale === "ar" ? "long" : "short", day: "numeric", month: locale === "ar" ? "long" : "short" }),
    });
  }
  return out;
}

export function Booking({ locale, turnstileKey, wa, tel }: { locale: Locale; turnstileKey?: string; wa: string; tel: string }) {
  const t = dict(locale);
  const b = bookingText(locale);
  const path = usePathname();
  const dlg = useRef<HTMLDialogElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState(false);
  const [run, setRun] = useState(0); // a fresh form each time the pop-up opens
  const [ctx, setCtx] = useState<{ id?: string; name?: string }>({});
  const [st, setSt] = useState<St>({ step: 1 });
  const [days, setDays] = useState<ReturnType<typeof nextDays>>([]);

  useEffect(() => {
    // Capture phase: runs before Next's <Link> handler, so preventDefault stops the page change.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("[data-book]");
      if (!a) return;
      e.preventDefault();
      setCtx({ id: a.getAttribute("data-book-project") || undefined, name: a.getAttribute("data-book-name") || undefined });
      setSt({ step: 1 }); // always starts again at step 1 with nothing chosen
      setDays(nextDays(locale));
      setRun((r) => r + 1);
      setOpen(true);
      dlg.current?.showModal();
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [locale]);

  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    const onClose = () => setOpen(false);
    d.addEventListener("close", onClose);
    return () => d.removeEventListener("close", onClose);
  }, []);

  // No page scrolling behind the pop-up.
  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
    return () => { document.documentElement.style.overflow = ""; };
  }, [open]);

  // Each new step is announced and keyboard users start from its title.
  useEffect(() => { if (open && st.step > 1) head.current?.focus(); }, [open, st.step]);

  const close = () => dlg.current?.close();
  const done = useCallback(() => setSt((o) => ({ ...o, step: 5 })), []);

  const isWa = st.method === "wa";
  const p = ctx.name;
  const day = days.find((x) => x.iso === st.day);
  const time = st.time ? digits(st.time, locale) : "";
  const mLabel = st.method ? b.methods[st.method][0] : "";
  const ready2 = !!(st.budget && st.timeline);
  const ready3 = !!(st.day && st.time);
  const shown = Math.min(st.step, 4);

  const chips = (key: "budget" | "timeline" | "pay" | "time", list: readonly string[], label: (v: string) => string) =>
    list.map((v) => (
      <button key={v} type="button" className="bk-chip" aria-pressed={st[key] === v} onClick={() => setSt((o) => ({ ...o, [key]: v }))}>{label(v)}</button>
    ));

  return (
    <dialog ref={dlg} className="bk" aria-labelledby="bk-h" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      {open && (
        <div className="bk-in">
          <div className="bk-head">
            <button type="button" className="bk-x" onClick={close} aria-label={b.close}>×</button>
            <span className="kicker">{p ? `${b.kicker} · ${p}` : b.kicker}</span>
            <h2 id="bk-h" ref={head} tabIndex={-1}>{isWa && st.step === 5 ? b.sent : b.titles[st.step - 1]}</h2>
            <div className="bk-bars" role="img" aria-label={fill(b.step, { n: digits(String(shown), locale) })}>
              {[1, 2, 3, 4].map((i) => <span key={i} className={i <= shown ? "on" : undefined} />)}
            </div>
          </div>

          <div className="bk-body on-light" key={st.step}>
            {st.step === 1 && (
              <div className="bk-methods">
                {METHODS.map((m, i) => (
                  <button key={m} type="button" className="bk-opt" style={{ ["--i" as string]: i } as React.CSSProperties}
                    aria-pressed={st.method === m} onClick={() => setSt((o) => ({ ...o, method: m, step: 2 }))}>
                    <span className="bk-ic" aria-hidden="true">{ICONS[m]}</span>
                    <span className="bk-txt">
                      <b>{b.methods[m][0]}</b>
                      <span>{m === "site" ? (p ? fill(b.methods.site[1], { p }) : b.methods.site[2]) : b.methods[m][1]}</span>
                    </span>
                    <span className="arr" aria-hidden="true">→</span>
                  </button>
                ))}
              </div>
            )}

            {st.step === 2 && (
              <>
                <div className="bk-q" role="group" aria-labelledby="bk-q1"><span id="bk-q1" className="label">{b.budget}</span><div>{chips("budget", BUDGETS, (v) => b.budgets[v as keyof typeof b.budgets])}</div></div>
                <div className="bk-q" role="group" aria-labelledby="bk-q2"><span id="bk-q2" className="label">{b.timeline}</span><div>{chips("timeline", TIMELINES, (v) => b.timelines[v as keyof typeof b.timelines])}</div></div>
                <div className="bk-q" role="group" aria-labelledby="bk-q3"><span id="bk-q3" className="label">{b.pay}</span><div>{chips("pay", PAYS, (v) => b.pays[v as keyof typeof b.pays])}</div></div>
                <div className="bk-nav">
                  <button type="button" className="bk-back" onClick={() => setSt((o) => ({ ...o, step: 1 }))}><span className="arr" aria-hidden="true">←</span> {b.back}</button>
                  <button type="button" className="btn btn--primary" disabled={!ready2} onClick={() => setSt((o) => ({ ...o, step: isWa ? 4 : 3 }))}>{b.next} <span className="arr" aria-hidden="true">→</span></button>
                </div>
              </>
            )}

            {st.step === 3 && (
              <>
                <div className="bk-days" role="group" aria-label={b.day}>
                  {days.map((d) => (
                    <button key={d.iso} type="button" className="bk-chip bk-day" aria-pressed={st.day === d.iso} aria-label={d.text}
                      onClick={() => setSt((o) => ({ ...o, day: d.iso }))}>
                      <span>{d.dow}</span><b className="num">{d.num}</b>
                    </button>
                  ))}
                </div>
                <div className="bk-times" role="group" aria-label={b.time}>{chips("time", TIMES, (v) => digits(v, locale))}</div>
                <p className="bk-note">{b.tz}</p>
                <div className="bk-nav">
                  <button type="button" className="bk-back" onClick={() => setSt((o) => ({ ...o, step: 2 }))}><span className="arr" aria-hidden="true">←</span> {b.back}</button>
                  <button type="button" className="btn btn--primary" disabled={!ready3} onClick={() => setSt((o) => ({ ...o, step: 4 }))}>{b.next} <span className="arr" aria-hidden="true">→</span></button>
                </div>
              </>
            )}

            {st.step === 4 && st.method && (
              <>
                <div className="bk-sum">
                  <span className="bk-ic" aria-hidden="true">{ICONS[st.method]}</span>
                  <span className="bk-txt">
                    <b>{mLabel}</b>
                    <span>
                      {!isWa && day && `${day.text} · ${time} · `}
                      {b.budgetWord} {b.budgets[st.budget as keyof typeof b.budgets]}
                      {st.pay && ` · ${b.pays[st.pay as keyof typeof b.pays]}`}
                    </span>
                  </span>
                  <button type="button" className="bk-change" onClick={() => setSt((o) => ({ ...o, step: 1 }))}>{b.change}</button>
                </div>
                <LeadForm key={run} t={t} projectId={ctx.id} source={path} turnstileKey={turnstileKey} reach={{ wa, tel }} noBestTime
                  submitLabel={isWa ? b.sendList : b.confirm} onDone={done}
                  extra={{ method: st.method, budget: st.budget ?? "", timeline: st.timeline ?? "", pay_by: st.pay ?? "", slot: !isWa && st.day && st.time ? `${st.day} ${st.time}` : "" }} />
              </>
            )}

            {st.step === 5 && (
              <div className="bk-done" role="status">
                <CheckCircleIcon />
                <p>
                  {isWa
                    ? (p ? fill(b.listSent, { p }) : b.listSentNoP)
                    : fill(p ? b.booked : b.bookedNoP, { m: mLabel, d: day?.text ?? "", t: time, p: p ?? "" })}
                </p>
                <button type="button" className="btn btn--dark" onClick={close}>{p ? fill(b.backTo, { p }) : b.done}</button>
              </div>
            )}
          </div>

          {(wa || tel) && (
            <div className="bk-foot">
              {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="lk-line"><WhatsAppIcon size={16} />{b.waNow}</a>}
              {tel && <a href={telHref(tel)} className="lk-line"><PhoneIcon size={16} />{b.callNow}</a>}
            </div>
          )}
        </div>
      )}
    </dialog>
  );
}
