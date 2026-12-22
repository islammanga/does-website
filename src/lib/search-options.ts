// The choices visitors search by, shared by the Home page and the Projects page.

/** The five destinations of the redesign. Each groups one or more areas (by slug); the
 *  first area's photo is the panel's picture. West Cairo = Sheikh Zayed + 6th of October. */
export const DESTINATIONS = [
  { key: "new-cairo", en: "New Cairo", ar: "القاهرة الجديدة", infoEn: "East Cairo", infoAr: "شرق القاهرة",
    areas: ["new-cairo", "mostakbal-city", "el-shorouk", "new-heliopolis"] },
  { key: "new-capital", en: "New Capital", ar: "العاصمة الإدارية", infoEn: "R7 · R8 · Downtown", infoAr: "R7 · R8 · داون تاون",
    areas: ["new-capital"] },
  { key: "north-coast", en: "North Coast", ar: "الساحل الشمالي", infoEn: "Mediterranean", infoAr: "البحر المتوسط",
    areas: ["north-coast"] },
  { key: "ain-sokhna", en: "Ain Sokhna", ar: "العين السخنة", infoEn: "Red Sea", infoAr: "البحر الأحمر",
    areas: ["ain-sokhna"] },
  { key: "west-cairo", en: "West Cairo", ar: "غرب القاهرة", infoEn: "Sheikh Zayed · October", infoAr: "الشيخ زايد · أكتوبر",
    areas: ["sheikh-zayed", "6th-october", "new-zayed"] },
] as const;

export const destinationParam = (d: (typeof DESTINATIONS)[number]) => d.areas.join(",");

/** Budget ranges in EGP, "min-max" as the projects filter reads them. */
export const BUDGETS = [
  { v: "", en: "Any budget", ar: "أي ميزانية" },
  { v: "3000000-5000000", en: "EGP 3M – 5M", ar: "٣ – ٥ ملايين ج.م" },
  { v: "5000000-10000000", en: "EGP 5M – 10M", ar: "٥ – ١٠ ملايين ج.م" },
  { v: "10000000-25000000", en: "EGP 10M – 25M", ar: "١٠ – ٢٥ مليون ج.م" },
  { v: "25000000-50000000", en: "EGP 25M – 50M", ar: "٢٥ – ٥٠ مليون ج.م" },
  { v: "50000000-", en: "EGP 50M – 124M+", ar: "٥٠ – ١٢٤ مليون ج.م فأكثر" },
] as const;

/** Property types. Residential is every project, so it adds no filter. */
export const TYPES = [
  { v: "", en: "Residential", ar: "سكني" },
  { v: "commercial", en: "Commercial", ar: "تجاري" },
  { v: "administrative", en: "Administrative", ar: "إداري" },
  { v: "medical", en: "Medical", ar: "طبي" },
] as const;

/** Property types on the Projects page. */
export const LIST_TYPES = [
  { v: "", en: "All types", ar: "كل الأنواع" },
  { v: "apartments", en: "Apartments", ar: "شقق" },
  { v: "villas", en: "Villas & townhouses", ar: "فيلات وتاون هاوس" },
  { v: "chalets", en: "Chalets", ar: "شاليهات" },
  { v: "commercial", en: "Commercial", ar: "تجاري" },
  { v: "administrative", en: "Administrative", ar: "إداري" },
  { v: "medical", en: "Medical", ar: "طبي" },
] as const;

/** Status chips on the Projects page. Off-plan = new launch + under construction. */
export const STATUS_CHIPS = [
  { v: "all", en: "All", ar: "الكل" },
  { v: "ready", en: "Ready to move", ar: "استلام فوري" },
  { v: "offplan", en: "Off-plan", ar: "تحت الإنشاء" },
] as const;
