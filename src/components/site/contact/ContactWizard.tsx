"use client";
// Contact page card: what → where → budget → name and mobile (design/source/Contact.dc.html).
// The three answers travel with the lead as its message.
import { useState } from "react";
import { digits, fill, type Dict, type Locale } from "@/lib/i18n";
import { bookingText } from "@/lib/booking";
import { LeadForm } from "../LeadForm";
import { CheckCircleIcon } from "../Icons";

type Opt = { icon: string; label: string; sub: string };

export function ContactWizard({ t, locale, areas, budgets, turnstileKey, reach, source }: {
  t: Dict; locale: Locale; areas: Opt[]; budgets: string[]; turnstileKey?: string; reach: { wa?: string; tel?: string }; source: string;
}) {
  const b = bookingText(locale);
  const [step, setStep] = useState(1);
  const [ans, setAns] = useState<string[]>([]);
  const [run, setRun] = useState(0);
  const goals: Opt[] = t.cfGoals.split(";").map((x, i) => { const [label, sub] = x.split("|"); return { icon: ["⌂", "◇", "☼", "▣"][i], label, sub }; });
  const notes = t.cfBudgets.split(";");
  const lists: Opt[][] = [goals, [...areas, { icon: "?", label: t.cfNotSure, sub: t.cfNotSureD }], budgets.map((x, i) => ({ icon: "◦", label: x, sub: notes[i] ?? "" }))];
  const titles = [t.cf1T, t.cf2T, t.cf3T, b.titles[3], t.cfSentT];
  const pick = (v: string) => { setAns((a) => [...a.slice(0, step - 1), v]); setStep(step + 1); };
  const area = ans[1] && ans[1] !== t.cfNotSure ? ans[1] : t.cfAreasFit;
  const shown = Math.min(step, 4);

  return (
    <div className="cw" aria-live="polite">
      <div className="cw-head">
        <span className="kicker">{step === 5 ? t.cfSentK : step === 4 ? t.cfLast : fill(t.cfStep, { n: digits(String(step), locale) })}</span>
        <h2>{titles[step - 1]}</h2>
        <div className="bk-bars" aria-hidden="true">{[1, 2, 3, 4].map((i) => <span key={i} className={i <= shown ? "on" : undefined} />)}</div>
      </div>
      <div className="cw-body on-light" key={step}>
        {step <= 3 && (
          <div className={`cw-opts${step === 3 ? " one" : ""}`}>
            {lists[step - 1].map((o, i) => (
              <button key={o.label} type="button" className="cw-opt" style={{ ["--i" as string]: i } as React.CSSProperties}
                aria-pressed={ans[step - 1] === o.label} onClick={() => pick(o.label)}>
                <span className="bk-ic" aria-hidden="true">{o.icon}</span>
                <span className="bk-txt"><b>{o.label}</b>{o.sub && <span>{o.sub}</span>}</span>
              </button>
            ))}
          </div>
        )}
        {step === 4 && (
          <>
            <div className="cw-sum">{ans.map((a) => <span key={a} className="chip">{a}</span>)}</div>
            <LeadForm key={run} t={t} source={source} turnstileKey={turnstileKey} reach={reach} noBestTime submitLabel={t.cfSend}
              message={fill(t.cfMsg, { g: ans[0] ?? "", a: ans[1] ?? "", b: ans[2] ?? "" })} onDone={() => setStep(5)} />
          </>
        )}
        {step === 5 && (
          <div className="bk-done" role="status">
            <CheckCircleIcon />
            <p>{fill(t.cfConfirm, { a: area })}</p>
            <button type="button" className="btn btn--outline-dark" onClick={() => { setAns([]); setStep(1); setRun((r) => r + 1); }}>{t.cfAgain}</button>
          </div>
        )}
        {step > 1 && step < 5 && (
          <button type="button" className="bk-back" onClick={() => setStep(step - 1)}><span className="arr" aria-hidden="true">←</span> {b.back}</button>
        )}
      </div>
    </div>
  );
}
