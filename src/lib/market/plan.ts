// Payment plans from the developers' Excel sheets are free text, one option per line, e.g.
//   "10% Down Payment; 7 Years"
//   "Equal 5 % Down Payment 8 Years -(5%) after 3 months - 0 Discount"
//   "10% down payment after discount, 5 years (30.0% discount)"
// parsePlan() reads each line into numbers so the portal can show "10% · 8 yrs" and
// work out a down payment and an approximate quarterly instalment.

export type PlanOption = {
  text: string;          // the original line
  down: number | null;   // % paid at booking
  years: number | null;  // instalment period
  extra: number;         // other lump payments in %, e.g. "5% after 3 months", "10% on delivery"
  discount: number;      // % off the price for this option
  increase: number;      // % added to the price for this option
};

const N = String.raw`(\d+(?:\.\d+)?)`;
const num = (s: string | undefined) => (s == null ? null : Number(s));

export function parseLine(text: string): PlanOption {
  const t = text.replace(/\s+/g, " ").trim();
  const down = num(t.match(new RegExp(`${N}\\s*%\\s*(?:down|dp\\b|d\\.p)`, "i"))?.[1]);
  const y = t.match(new RegExp(`${N}\\s*years?`, "i"));
  const m = !y ? t.match(new RegExp(`(?:^|[|,;-])\\s*${N}\\s*months?\\b(?!\\s*\\))`, "i")) : null;
  const years = y ? Number(y[1]) : m ? Number(m[1]) / 12 : null;
  let extra = 0;
  for (const x of t.matchAll(new RegExp(`\\(?\\s*${N}\\s*%\\s*\\)?\\s*(?:after\\s+\\d+\\s*months?|bulk\\s+on\\s+delivery|on\\s+delivery)`, "gi"))) extra += Number(x[1]);
  const discount = num(t.match(new RegExp(`${N}\\s*%\\s*discount`, "i"))?.[1]) ?? 0;
  const increase = num(t.match(new RegExp(`${N}\\s*%\\s*increase`, "i"))?.[1]) ?? 0;
  return { text: t, down, years, extra: Math.min(extra, 90), discount, increase };
}

export function parsePlan(raw: string | null | undefined): PlanOption[] {
  return [...new Set((raw ?? "").split("\n").map((l) => l.trim()).filter(Boolean))].map(parseLine);
}

/** The option a partner usually leads with: the longest period, then the lowest down payment. */
export function mainOption(opts: PlanOption[]): PlanOption | null {
  const ok = opts.filter((o) => o.years != null && o.years >= 1);
  if (!ok.length) return opts[0] ?? null;
  return [...ok].sort((a, b) => b.years! - a.years! || (a.down ?? 100) - (b.down ?? 100))[0];
}

const fmtN = (n: number) => String(Math.round(n * 10) / 10);
/** "10% · 8 yrs" */
export function planShort(o: PlanOption | null) {
  if (!o || (o.down == null && o.years == null)) return "—";
  if (o.down != null && o.down >= 100) return "Cash";
  const yrs = o.years == null ? "" : o.years < 1 ? `${Math.round(o.years * 12)} mo` : `${fmtN(o.years)} yr${o.years === 1 ? "" : "s"}`;
  return [o.down != null ? `${fmtN(o.down)}%` : "", yrs].filter(Boolean).join(" · ");
}
/** "10% down · 8 years · 5% off" */
export function planLong(o: PlanOption | null) {
  if (!o || (o.down == null && o.years == null)) return o?.text ?? "";
  if (o.down != null && o.down >= 100) return o.discount ? `Cash · ${fmtN(o.discount)}% off` : "Cash";
  const yrs = o.years == null ? "" : o.years < 1 ? `${Math.round(o.years * 12)} months` : `${fmtN(o.years)} year${o.years === 1 ? "" : "s"}`;
  return [o.down != null ? `${fmtN(o.down)}% down` : "", yrs, o.discount ? `${fmtN(o.discount)}% off` : "", o.increase ? `${fmtN(o.increase)}% added` : ""].filter(Boolean).join(" · ");
}

/** Down payment and the equal quarterly instalment for a price (approximate: before maintenance and club fees). */
export function instalments(price: number | null | undefined, o: PlanOption | null) {
  if (!price || !o || o.down == null) return null;
  const base = Number(price) * (1 - o.discount / 100) * (1 + o.increase / 100);
  const down = (base * o.down) / 100;
  const quarters = o.years != null && o.years >= 1 ? Math.round(o.years * 4) : 0;
  const rest = base * (1 - (o.down + o.extra) / 100);
  return { price: base, down, quarters, quarterly: quarters ? rest / quarters : null, extra: o.extra };
}

/** "Ready to Move" → "Ready now", "4 Years" → "4 yrs". */
export function deliveryShort(d: string | null | undefined, status?: string | null) {
  const s = (d ?? "").trim();
  if (/ready/i.test(s) || (!s && status === "ready")) return "Ready now";
  if (!s) return "—";
  return s.replace(/\b(\d+(?:\.\d+)?)\s*Years?\b/gi, (_, n) => `${n} yr${n === "1" ? "" : "s"}`).replace(/\bMonths?\b/gi, "mo").replace(/\s*:\s*/g, " – ");
}
