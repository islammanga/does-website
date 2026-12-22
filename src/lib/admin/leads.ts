// Lead statuses and how a lead is described in the admin inbox (supabase/18-admin-leads.sql).
export const LEAD_STATUSES = [
  ["new", "New"], ["booked", "Call booked"], ["contacted", "Contacted"], ["sale", "Sale"], ["not_now", "Not now"],
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number][0];
export const isLeadStatus = (s: unknown): s is LeadStatus => LEAD_STATUSES.some(([k]) => k === s);
export const leadStatusLabel = (s: string) => LEAD_STATUSES.find(([k]) => k === s)?.[1] ?? s;

const METHOD: Record<string, string> = {
  call: "Phone call", meeting: "Office visit", video: "Video call", site: "Site visit", pricelist: "Price list", form: "Contact form",
};
const BUDGET: Record<string, string> = { "3-5M": "EGP 3M – 5M", "5-10M": "EGP 5M – 10M", "10-25M": "EGP 10M – 25M", "25-50M": "EGP 25M – 50M", "50M+": "EGP 50M +" };
const TIMELINE: Record<string, string> = { now: "Ready now", "3m": "In about 3 months", later: "Later" };
const PAY: Record<string, string> = { instalments: "Instalments", cash: "Cash" };

type LeadLike = { method?: string | null; source_page?: string | null; budget?: string | null; timeline?: string | null; pay_by?: string | null };

/** What the visitor asked for. Older leads have no method: they came from a form. */
export function leadWants(l: LeadLike) {
  if (l.method) return METHOD[l.method] ?? l.method;
  return /\/projects\//.test(l.source_page ?? "") ? "Project form" : "Contact form";
}

/** Where on the website the lead was sent from. */
export function leadFrom(l: LeadLike) {
  const p = (l.source_page ?? "").replace(/^https?:\/\/[^/]+/, "").split(/[?#]/)[0];
  const ar = /^\/ar(\/|$)/.test(p) ? " (Arabic)" : "";
  const rest = p.replace(/^\/(en|ar)(?=\/|$)/, "");
  let where = "Website";
  if (l.method) where = "Booking pop-up";
  else if (/^\/projects\//.test(rest)) where = "Project page";
  else if (/^\/contact/.test(rest)) where = "Contact page";
  else if (/^\/developers/.test(rest)) where = "Developer page";
  else if (rest === "" || rest === "/") where = "Home page";
  return where + ar;
}

export const leadBudget = (v?: string | null) => (v ? BUDGET[v] ?? v : "");
export const leadTimeline = (v?: string | null) => (v ? TIMELINE[v] ?? v : "");
export const leadPay = (v?: string | null) => (v ? PAY[v] ?? v : "");
