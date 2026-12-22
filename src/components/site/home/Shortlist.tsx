"use client";
// "Not sure where to start? Answer three questions." Goal → area → budget, then name and
// number. The answers travel with the enquiry as its message, so the advisor sees them.
import { useState } from "react";
import { fill, type Dict } from "@/lib/i18n";
import { LeadForm } from "../LeadForm";

export function Shortlist({ t, areas, budgets, turnstileKey, source, digits }: {
  t: Dict; areas: string[]; budgets: string[]; turnstileKey?: string; source: string;
  /** Step numbers in the visitor's digits. */ digits: string[];
}) {
  const [step, setStep] = useState(1);
  const [ans, setAns] = useState<{ goal?: string; area?: string; budget?: string }>({});
  const goals = t.asGoals.split("|");
  const pick = (k: "goal" | "area" | "budget", v: string) => { setAns((o) => ({ ...o, [k]: v })); setStep((s) => s + 1); };
  const area = ans.area === t.asNotSure ? t.asOpen : fill(t.asIn, { a: ans.area ?? "" });
  const summary = `${ans.goal ?? ""}${area}${fill(t.asBudget, { b: ans.budget ?? "" })}`;

  const Options = ({ list, k }: { list: string[]; k: "goal" | "area" | "budget" }) => (
    <div className="as-opts">
      {list.map((o) => (
        <button key={o} type="button" className="as-opt" aria-pressed={ans[k] === o} onClick={() => pick(k, o)}>{o}</button>
      ))}
    </div>
  );
  const Back = () => <button type="button" className="as-link" onClick={() => setStep((s) => s - 1)}><span className="arr-back" aria-hidden="true">←</span> {t.asBack}</button>;

  return (
    <>
      <div className="as-dots" aria-hidden="true">
        {[1, 2, 3, 4].map((n) => <span key={n} className={n <= step ? "on" : ""} />)}
      </div>
      <div className="as-panel" aria-live="polite">
        {step === 1 && <><p className="label">{fill(t.asStep, { n: digits[0] })}</p><h3>{t.asQ1}</h3><Options list={goals} k="goal" /></>}
        {step === 2 && <><p className="label">{fill(t.asStep, { n: digits[1] })}</p><h3>{t.asQ2}</h3><Options list={[...areas, t.asNotSure]} k="area" /><Back /></>}
        {step === 3 && <><p className="label">{fill(t.asStep, { n: digits[2] })}</p><h3>{t.asQ3}</h3><Options list={budgets} k="budget" /><Back /></>}
        {step === 4 && (
          <>
            <p className="label label--sand">{t.asReady}</p>
            <h3 className="as-summary">{summary}</h3>
            <LeadForm t={t} source={source} turnstileKey={turnstileKey} noBestTime
              message={fill(t.asMsg, { s: summary })} submitLabel={t.asSend} />
            <button type="button" className="as-link" onClick={() => { setAns({}); setStep(1); }}>↺ {t.asRestart}</button>
          </>
        )}
      </div>
    </>
  );
}
