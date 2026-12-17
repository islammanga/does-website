import { dict, fill, fmtNum, fmtPct, formatPrice, L, type Locale, yearsWord } from "@/lib/i18n";
import type { Row } from "@/lib/data";

/** The facts the project page leads with, and a short description for projects that have none
 *  written yet (pages made from the Excel files). Also used for Google and link previews. */
export function projectSummary(pr: Row, locale: Locale) {
  const t = dict(locale);
  const plans: Row[] = pr.plans ?? [];
  const place = [pr.district, L(pr.area, "name", locale)].filter(Boolean).join(locale === "ar" ? "، " : ", ");
  const dev = pr.developer as Row | null;
  const minDown = plans.filter((x) => x.down_payment_pct != null && x.down_payment_pct < 100).map((x) => x.down_payment_pct);
  const maxYears = plans.map((x) => x.years ?? 0);
  const down: number | null = minDown.length ? Math.min(...minDown) : pr.down_payment_pct;
  const yrs: number | null = maxYears.length ? Math.max(...maxYears) : pr.installment_years;
  const yearsText = (n: number) => `${fmtNum(n, locale)} ${locale === "ar" ? yearsWord(n, locale) : "years"}`;
  const about: string = L(pr, "description", locale) || [
    fill(t.autoAbout, {
      p: L(pr, "name", locale), status: t[`statusWord_${pr.status}` as keyof typeof t] ?? "",
      dev: L(dev, "name", locale) || "—", place: place || "Egypt",
    }),
    pr.price_from ? fill(t.autoPrice, { price: formatPrice(pr.price_from, locale) }) : "",
    down != null && yrs ? fill(t.autoPlan, { down: fmtPct(down, locale), years: yearsText(yrs) }) : "",
    t.autoAsk,
  ].join("");
  return { place, dev, down, yrs, about };
}
