// The choices visitors search by, shared by the Home page and the Projects page.

/** The five destinations of the redesign. Each groups one or more areas (by slug); the
 *  first area's photo is the panel's picture. West Cairo = Sheikh Zayed + 6th of October. */
export const DESTINATIONS = [
  { key: "new-cairo", en: "New Cairo", ar: "القاهرة الجديدة", infoEn: "East Cairo", infoAr: "شرق القاهرة",
    areas: ["new-cairo", "mostakbal-city", "el-shorouk", "new-heliopolis"],
    kickEn: "New Cairo · Mostakbal City", kickAr: "القاهرة الجديدة · مدينة المستقبل",
    blurbEn: "Cairo’s most requested address, with mature compounds and the newer Mostakbal City next door.",
    blurbAr: "أكثر عناوين القاهرة طلبًا، بكمباونداتها المكتملة ومدينة المستقبل الأحدث بجوارها." },
  { key: "new-capital", en: "New Capital", ar: "العاصمة الإدارية", infoEn: "R7 · R8 · Downtown", infoAr: "R7 · R8 · داون تاون",
    areas: ["new-capital"],
    kickEn: "R7 · R8 · Downtown", kickAr: "R7 · R8 · داون تاون",
    blurbEn: "The New Administrative Capital, with residential districts beside the government and business quarters.",
    blurbAr: "العاصمة الإدارية الجديدة، بأحيائها السكنية بجوار الحي الحكومي وحي المال والأعمال." },
  { key: "north-coast", en: "North Coast", ar: "الساحل الشمالي", infoEn: "Mediterranean", infoAr: "البحر المتوسط",
    areas: ["north-coast"],
    kickEn: "Summer homes · Chalets · Villas", kickAr: "بيوت صيفية · شاليهات · فيلات",
    blurbEn: "Beachfront resorts along the Mediterranean, for summers with family and for holiday-home investment.",
    blurbAr: "منتجعات على شاطئ المتوسط، لصيف مع العائلة ولاستثمار بيوت العطلات." },
  { key: "ain-sokhna", en: "Ain Sokhna", ar: "العين السخنة", infoEn: "Red Sea", infoAr: "البحر الأحمر",
    areas: ["ain-sokhna"],
    kickEn: "Galala · Red Sea coast", kickAr: "الجلالة · ساحل البحر الأحمر",
    blurbEn: "The closest sea to Cairo, about two hours away, with mountain and beach resorts all year round.",
    blurbAr: "أقرب بحر للقاهرة، على بعد ساعتين تقريبًا، بمنتجعات جبلية وشاطئية طوال العام." },
  { key: "west-cairo", en: "West Cairo", ar: "غرب القاهرة", infoEn: "Sheikh Zayed · October", infoAr: "الشيخ زايد · أكتوبر",
    areas: ["sheikh-zayed", "6th-october", "new-zayed"],
    kickEn: "Sheikh Zayed · 6th of October", kickAr: "الشيخ زايد · السادس من أكتوبر",
    blurbEn: "Established family compounds west of the Nile, close to schools, clubs and the Cairo–Alex road.",
    blurbAr: "كمباوندات عائلية راسخة غرب النيل، قريبة من المدارس والنوادي وطريق القاهرة–الإسكندرية." },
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
