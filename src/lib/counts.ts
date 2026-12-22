import { fill, fmtNum, type Locale } from "@/lib/i18n";

/** "12 projects" / "١٢ مشروعًا". Arabic counted nouns change with the number:
 *  1 · 2 · 3–10 (plural) · 11 and more (singular). */
export function countText(n: number, locale: Locale, en: [string, string], ar: [string, string, string, string]) {
  if (locale !== "ar") return n === 1 ? en[0] : fill(en[1], { n: fmtNum(n, locale) });
  if (n === 1) return ar[0];
  if (n === 2) return ar[1];
  const r = n % 100;
  return `${fmtNum(n, locale)} ${r >= 3 && r <= 10 ? ar[2] : ar[3]}`;
}

export const devsText = (n: number, l: Locale) => countText(n, l, ["1 developer", "{n} developers"], ["مطوّر واحد", "مطوّران", "مطوّرين", "مطوّرًا"]);
export const projText = (n: number, l: Locale) => countText(n, l, ["1 project", "{n} projects"], ["مشروع واحد", "مشروعان", "مشروعات", "مشروعًا"]);
