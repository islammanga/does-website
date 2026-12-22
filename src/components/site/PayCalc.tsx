"use client";
// "What you'd really pay": down payment and each instalment for the starting unit, monthly or quarterly.
import { useState } from "react";
import { fill, fmtNum, fmtPct, formatPrice, type Locale } from "@/lib/i18n";

type T = { basedOn: string; monthly: string; quarterly: string; downPayment: string; eachMonth: string; eachQuarter: string; cashDiscount: string; askAdvisor: string; payNote: string; payFreq: string; upToPct: string };

export function PayCalc({ price, downPct, years, cashPct, locale, t, basis }: {
  price: number; downPct: number; years: number; cashPct?: number | null; locale: Locale; t: T; basis: string;
}) {
  const [q, setQ] = useState(false);
  const down = (price * downPct) / 100;
  const n = years * (q ? 4 : 12);
  const each = (price - down) / n;
  return (
    <div className="pay">
      <div className="pay-top">
        <p>{basis}</p>
        <div className="seg seg--dark" role="group" aria-label={t.payFreq}>
          <button type="button" aria-pressed={!q} onClick={() => setQ(false)}>{t.monthly}</button>
          <button type="button" aria-pressed={q} onClick={() => setQ(true)}>{t.quarterly}</button>
        </div>
      </div>
      <div className="pay-nums" aria-live="polite">
        <div><span className="label">{t.downPayment}</span><b className="num">{formatPrice(Math.round(down), locale)}</b></div>
        <div><span className="label">{fill(q ? t.eachQuarter : t.eachMonth, { n: fmtNum(n, locale) })}</span><b className="num">≈ {formatPrice(Math.round(each), locale)}</b></div>
        <div>
          <span className="label">{t.cashDiscount}</span>
          {cashPct ? <b className="num">{fill(t.upToPct, { n: fmtPct(cashPct, locale) })}</b>
            : <a href={`/${locale}/contact`} data-book="" className="pay-ask"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="5" y="11" width="14" height="10" rx="1" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>{t.askAdvisor}</a>}
        </div>
      </div>
      <div className="pay-bar" aria-hidden="true"><span style={{ width: `${Math.min(100, Math.max(2, downPct))}%` }} /></div>
      <p className="pay-note">{t.payNote}</p>
    </div>
  );
}
