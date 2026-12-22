// Offers ("Send to client"): what one item of an offer holds, and the WhatsApp message in
// English or Egyptian Arabic. Used by the Send screen (live preview), the saved offer and its PDF.
// Commission is never part of anything here: these are what the client receives.
import { instalments, planLong, type PlanOption } from "@/lib/market/plan";

export type OfferItem = {
  pid: string;            // market project id
  p: string;              // project name
  w: string;              // where, e.g. "R7, New Capital"
  dev: string;            // developer
  ready: boolean;
  dl: string;             // delivery, e.g. "Ready now", "4 yrs"
  t: string;              // unit type ("" for a whole project)
  cat: string;            // unit category (apartment, villa…)
  ph: string;             // phase
  b: number | null;       // bedrooms
  s: string;              // size text, e.g. "156 m²" or "138 – 217 m²"
  pr: number | null;      // price (from)
  plans: PlanOption[];    // the payment plan options for this unit / project
  cash: string;           // cash discount text from the price sheet
};

export type Lang = "en" | "ar";
export const STATUSES = [["follow_up", "Follow up today"], ["waiting", "Waiting for reply"], ["visit", "Visit booked"], ["sold", "Sold"]] as const;
export type OfferStatus = (typeof STATUSES)[number][0];

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
export const arDigits = (s: string | number) => String(s).replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)]).replace(/,/g, "٬").replace(/\.(?=[٠-٩])/g, "٫");
export const money = (n: number | null | undefined, lang: Lang) => {
  if (n == null) return lang === "ar" ? "السعر عند الطلب" : "price on request";
  const v = Math.round(n).toLocaleString("en-US");
  return lang === "ar" ? `${arDigits(v)} ج.م` : `EGP ${v}`;
};

const CAT_AR: Record<string, string> = {
  apartment: "شقة", duplex: "دوبلكس", penthouse: "بنتهاوس", studio: "ستوديو", townhouse: "تاون هاوس",
  twinhouse: "توين هاوس", villa: "فيلا", chalet: "شاليه", office: "مكتب", retail: "محل تجاري", other: "وحدة",
};
const PLACE_AR: Record<string, string> = {
  "New Capital": "العاصمة الإدارية", "New Cairo": "القاهرة الجديدة", "West Cairo": "غرب القاهرة", "El Shorouk City": "مدينة الشروق",
  "Mostakbal City": "مدينة المستقبل", "New Heliopolis": "هليوبوليس الجديدة", "North Coast": "الساحل الشمالي", "Ain Sokhna": "العين السخنة",
  "Sheikh Zayed": "الشيخ زايد", "6th of October": "٦ أكتوبر",
};
const placeAr = (w: string) => w.split(", ").map((x) => PLACE_AR[x] ?? x).join("، ");

const fmtN = (n: number) => String(Math.round(n * 10) / 10);
/** Arabic counted nouns: 1 سنة · 2 سنتين · 3–10 سنين · 11+ سنة (with Arabic digits). */
function arCount(n: number, one: string, two: string, few: string, many: string) {
  if (n === 1) return one;
  if (n === 2) return two;
  if (!Number.isInteger(n)) return `${arDigits(fmtN(n))} ${many}`;
  return `${arDigits(n)} ${n >= 3 && n <= 10 ? few : many}`;
}
const arYears = (n: number) => arCount(n, "سنة", "سنتين", "سنين", "سنة");
export function planText(o: PlanOption | null, lang: Lang, cash?: string) {
  if (!o) return "";
  if (lang === "en") {
    if (o.down != null && o.down >= 100) return `Cash${o.discount ? `, ${fmtN(o.discount)}% off` : cash ? ` (${cash})` : ""}`;
    if (o.down != null && o.years != null && o.years >= 1) return `${fmtN(o.down)}% down, then ${fmtN(o.years)} years of quarterly instalments${o.discount ? ` (${fmtN(o.discount)}% off the price)` : ""}${o.extra ? `, plus ${fmtN(o.extra)}% in other payments` : ""}`;
    return planLong(o) || o.text;
  }
  if (o.down != null && o.down >= 100) return `كاش${o.discount ? `، بخصم ${arDigits(fmtN(o.discount))}٪` : ""}`;
  if (o.down != null && o.years != null && o.years >= 1) {
    return `مقدّم ${arDigits(fmtN(o.down))}٪ والباقي على ${arYears(Math.round(o.years * 10) / 10)}، أقساط ربع سنوية${o.discount ? ` (بخصم ${arDigits(fmtN(o.discount))}٪)` : ""}${o.extra ? `، و${arDigits(fmtN(o.extra))}٪ دفعات إضافية` : ""}`;
  }
  return o.text;
}

function deliveryText(i: OfferItem, lang: Lang) {
  if (lang === "en") return i.ready || /ready/i.test(i.dl) ? "Ready to move now." : i.dl && i.dl !== "—" ? `Delivery in ${i.dl.replace(/\byrs?\b/, (w) => (w === "yr" ? "year" : "years")).replace(/\bmo\b/, "months")}.` : "";
  if (i.ready || /ready/i.test(i.dl)) return "استلام فوري.";
  const m = i.dl.match(/(\d+(?:\.\d+)?)\s*(yrs?|mo)/);
  if (!m) return "";
  const v = Number(m[1]);
  return `الاستلام خلال ${m[2] === "mo" ? arCount(v, "شهر", "شهرين", "شهور", "شهر") : arYears(v)}.`;
}

function unitLine(i: OfferItem, lang: Lang) {
  if (!i.t) { // a whole project
    return lang === "ar"
      ? `• أسعار تبدأ من ${money(i.pr, "ar")}${i.s ? ` · مساحات ${arDigits(i.s.replace("m²", "م²"))}` : ""}`
      : `• From ${money(i.pr, "en")}${i.s ? ` · sizes ${i.s}` : ""}`;
  }
  if (lang === "ar") {
    const beds = i.b == null ? "" : i.b === 0 ? " · ستوديو" : ` · ${arCount(i.b, "غرفة واحدة", "غرفتين", "غرف", "غرفة")}`;
    return `• ${CAT_AR[i.cat] ?? i.t}${beds} · ${arDigits(i.s.replace("m²", "م²"))} · ${money(i.pr, "ar")}`;
  }
  const beds = i.b == null ? "" : i.b === 0 ? " · studio" : ` · ${i.b} bed${i.b === 1 ? "" : "s"}`;
  return `• ${i.t}${i.ph ? ` (${i.ph})` : ""}${beds} · ${i.s} · ${money(i.pr, "en")}`;
}

/** The WhatsApp message. `plan` is the chosen option for a one-project offer; otherwise each project's main plan. */
export function offerMessage(o: { items: OfferItem[]; client: string; lang: Lang; plan: PlanOption | null; note: string; partner: string; mainPlans: Record<string, PlanOption | null> }) {
  const ar = o.lang === "ar";
  const name = o.client.trim() || (ar ? "حضرتك" : "there");
  const groups = [...new Map(o.items.map((i) => [i.pid, o.items.filter((x) => x.pid === i.pid)])).values()];
  const whole = o.items.every((i) => !i.t);
  const what = ar ? (whole ? "المشروعات" : "الوحدات") : whole ? "projects" : "units";
  const sign = `${o.partner || (ar ? "مستشارك" : "Your advisor")} · ${ar ? "دوز للاستثمار" : "Dose Investment"}`;
  const block = (g: OfferItem[], one: boolean) => {
    const head = g[0];
    const plan = one ? o.plan : o.mainPlans[head.pid] ?? null;
    const pt = planText(plan, o.lang, head.cash);
    const lines = [
      ...(one ? [] : [`${head.p}${head.w ? ` (${ar ? placeAr(head.w) : head.w})` : ""}`]),
      ...g.map((i) => unitLine(i, o.lang)),
      ...(pt ? [ar ? `السداد: ${pt}.` : `Payment: ${pt}.`] : []),
      ...(deliveryText(head, o.lang) ? [deliveryText(head, o.lang)] : []),
    ];
    return lines.join("\n");
  };
  const one = groups.length === 1;
  const first = groups[0]?.[0];
  const intro = ar
    ? `أهلًا ${name}، زي ما اتفقنا، دي ${what} اللي اخترتها لحضرتك${one && first ? ` في ${first.p}${first.w ? ` (${placeAr(first.w)})` : ""}` : ""}:`
    : `Hello ${name}, as promised, here are the ${what} I picked for you${one && first ? ` at ${first.p}${first.w ? ` (${first.w})` : ""}` : ""}:`;
  const body = groups.map((g) => block(g, one)).join("\n\n");
  const note = o.note.trim();
  const ask = ar ? "تحب أحجز لك معاينة الأسبوع ده؟" : "Shall I book you a site visit this week?";
  return [intro, body, ...(note ? [note] : []), `${ask}\n${sign}`].join("\n\n");
}

/** A short follow-up message for Offers sent. */
export function followUpMessage(o: { client: string; project: string; lang: Lang; partner: string }) {
  const first = o.client.trim();
  return o.lang === "ar"
    ? `أهلًا ${first || "حضرتك"}، بطمّن على حضرتك بخصوص ${o.project}. لو تحب نحجز معاينة أو أبعت تفاصيل أكتر، أنا موجود.\n${o.partner} · دوز للاستثمار`
    : `Hello ${first || "there"}, just checking in about ${o.project}. If you'd like a site visit or more details, I'm here.\n${o.partner} · Dose Investment`;
}

export const offerTotal = (items: OfferItem[]) => {
  const v = items.filter((i) => i.t && i.pr != null).map((i) => i.pr!);
  return v.length ? v.reduce((a, b) => a + b, 0) : null;
};
/** "01001234567" → "201001234567"; "+971 50…" → "97150…". */
export function waNumber(raw: string) {
  let d = raw.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (/^01\d{9}$/.test(d)) d = `2${d}`;
  return d.replace(/\D/g, "");
}

export { instalments };
