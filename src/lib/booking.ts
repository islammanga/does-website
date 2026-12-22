// The booking pop-up's choices and words (design/HANDOFF.md §5). Shared by the pop-up and the
// server action, which turns the chosen codes into an English line for the team.

export const METHODS = ["call", "meet", "video", "site", "wa"] as const;
export const BUDGETS = ["3-5M", "5-10M", "10-25M", "25-50M", "50M+"] as const;
export const TIMELINES = ["now", "3m", "later"] as const;
export const PAYS = ["instalments", "cash"] as const;
export const TIMES = ["11:00", "13:00", "15:00", "17:00", "19:00", "21:00"] as const;

/** What the database stores in leads.method (supabase/16-redesign.sql). */
export const METHOD_DB: Record<(typeof METHODS)[number], string> = { call: "call", meet: "meeting", video: "video", site: "site", wa: "pricelist" };

const en = {
  kicker: "Private consultation",
  titles: ["How would you like to talk?", "So your advisor comes prepared", "Pick a time that suits you", "Where should we reach you?", "You’re booked"],
  sent: "On its way",
  step: "Step {n} of 4",
  methods: {
    call: ["Phone call", "An advisor calls you at your time"],
    meet: ["Meeting at our office", "Coffee and the full comparison"],
    video: ["Video call", "Ideal if you live abroad"],
    site: ["Site visit", "We take you to {p}", "We take you to see the projects"],
    wa: ["Just send me the price list", "On WhatsApp, today"],
  },
  budget: "Your budget (EGP)", budgetWord: "Budget",
  budgets: { "3-5M": "3M – 5M", "5-10M": "5M – 10M", "10-25M": "10M – 25M", "25-50M": "25M – 50M", "50M+": "50M – 124M+" },
  timeline: "When do you plan to buy?",
  timelines: { now: "Ready now", "3m": "Within 3 months", later: "Later this year" },
  pay: "How would you pay?",
  pays: { instalments: "Instalments", cash: "Cash" },
  day: "Day", time: "Time",
  tz: "Cairo time (GMT+2). Abroad? We call you at your local time.",
  back: "Back", next: "Continue", change: "Change",
  confirm: "Confirm my booking", sendList: "Send me the price list",
  booked: "{m} on {d} at {t}. We’ll confirm on WhatsApp and send {p}’s price list before the call.",
  bookedNoP: "{m} on {d} at {t}. We’ll confirm on WhatsApp before the call.",
  listSent: "{p}’s price list is on its way to your WhatsApp.",
  listSentNoP: "An advisor will send you today’s price lists on WhatsApp.",
  backTo: "Back to {p}", done: "Done", close: "Close",
  waNow: "WhatsApp now", callNow: "Call now",
};

const ar: typeof en = {
  kicker: "استشارة خاصة",
  titles: ["كيف تحب أن نتحدث؟", "ليأتي مستشارك مستعدًا", "اختر وقتًا يناسبك", "كيف نتواصل معك؟", "تم الحجز"],
  sent: "في الطريق إليك",
  step: "الخطوة {n} من ٤",
  methods: {
    call: ["مكالمة هاتفية", "يتصل بك مستشار في الوقت الذي يناسبك"],
    meet: ["اجتماع في مكتبنا", "قهوة ومقارنة كاملة"],
    video: ["مكالمة فيديو", "مثالية لو كنت مقيمًا بالخارج"],
    site: ["زيارة للموقع", "نصطحبك إلى {p}", "نصطحبك لمعاينة المشروعات"],
    wa: ["أرسلوا لي قائمة الأسعار فقط", "على واتساب، اليوم"],
  },
  budget: "ميزانيتك (ج.م)", budgetWord: "الميزانية",
  budgets: { "3-5M": "٣ – ٥ ملايين", "5-10M": "٥ – ١٠ ملايين", "10-25M": "١٠ – ٢٥ مليونًا", "25-50M": "٢٥ – ٥٠ مليونًا", "50M+": "٥٠ – ١٢٤ مليونًا فأكثر" },
  timeline: "متى تخطط للشراء؟",
  timelines: { now: "جاهز الآن", "3m": "خلال ٣ أشهر", later: "في وقت لاحق هذا العام" },
  pay: "كيف ستدفع؟",
  pays: { instalments: "تقسيط", cash: "كاش" },
  day: "اليوم", time: "الوقت",
  tz: "توقيت القاهرة (GMT+2). خارج مصر؟ نتصل بك في توقيتك المحلي.",
  back: "رجوع", next: "متابعة", change: "تغيير",
  confirm: "أكّد حجزي", sendList: "أرسلوا لي قائمة الأسعار",
  booked: "{m} يوم {d} الساعة {t}. سنؤكد على واتساب ونرسل قائمة أسعار {p} قبل المكالمة.",
  bookedNoP: "{m} يوم {d} الساعة {t}. سنؤكد الموعد على واتساب قبل المكالمة.",
  listSent: "قائمة أسعار {p} في طريقها إلى واتساب الخاص بك.",
  listSentNoP: "سيرسل لك مستشار قوائم الأسعار اليوم على واتساب.",
  backTo: "العودة إلى {p}", done: "تم", close: "إغلاق",
  waNow: "واتساب الآن", callNow: "اتصل الآن",
};

export const bookingText = (locale: string) => (locale === "ar" ? ar : en);
export type BookingText = typeof en;

/** The team's English line for a booking, e.g. "Booking: Phone call · 2026-12-23 11:00 Cairo · Budget 5M – 10M · Within 3 months · Instalments". */
export function bookingSummary(b: { method: string; slot?: string; budget?: string; timeline?: string; pay?: string }) {
  const m = en.methods[b.method as keyof typeof en.methods]?.[0] ?? b.method;
  return [
    `Booking: ${m}`,
    b.slot ? `${b.slot} Cairo` : "",
    b.budget ? `Budget ${en.budgets[b.budget as keyof typeof en.budgets] ?? b.budget}` : "",
    b.timeline ? en.timelines[b.timeline as keyof typeof en.timelines] : "",
    b.pay ? en.pays[b.pay as keyof typeof en.pays] : "",
  ].filter(Boolean).join(" · ");
}
