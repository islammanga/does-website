export const LOCALES = ["en", "ar"] as const;
export type Locale = (typeof LOCALES)[number];
/** Language the site opens in. Change to "ar" to make Arabic the default. */
export const DEFAULT_LOCALE: Locale = "en";

export function isLocale(v: string): v is Locale {
  return (LOCALES as readonly string[]).includes(v);
}
export const dirOf = (l: Locale) => (l === "ar" ? "rtl" : "ltr");

/** Pick the right language column: L(row, "name", "ar") → row.name_ar (falls back to English). */
export function L(row: Record<string, unknown> | null | undefined, field: string, locale: Locale): string {
  if (!row) return "";
  const v = row[`${field}_${locale}`] as string | undefined;
  return (v && v.trim()) || (row[`${field}_en`] as string) || "";
}

export function lines(text: string | null | undefined): string[] {
  return (text ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
}

/** Numbers in the visitor's digits: 12 → "١٢" in Arabic. Years etc.: pass { grouping: false } so 2027 isn't "2,027". */
export function fmtNum(n: number | string | null | undefined, locale: Locale, o: { grouping?: boolean } = {}) {
  if (n == null || n === "") return "—";
  const v = Number(n);
  if (Number.isNaN(v)) return String(n);
  return new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 2, useGrouping: o.grouping ?? true }).format(v);
}
/** 10 → "10%" / "١٠٪" */
export const fmtPct = (n: number | string | null | undefined, locale: Locale) =>
  n == null || n === "" ? "—" : `${fmtNum(n, locale)}${locale === "ar" ? "٪" : "%"}`;

/** Free text with numbers (e.g. bedrooms "3 – 4"): Arabic digits on the Arabic site. */
export function digits(s: string | null | undefined, locale: Locale) {
  const v = s ?? "";
  return locale === "ar" ? v.replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]) : v;
}

/** "years" after a number. Arabic uses the singular "سنة" from 11 up (١٢ سنة, not ١٢ سنوات). */
export function yearsWord(n: number | null | undefined, locale: Locale) {
  if (locale === "ar") return n != null && n >= 11 ? "سنة" : "سنوات";
  return "yrs";
}

/** "Up to {n}" → "Up to 40%": fills {name} placeholders. */
export const fill = (text: string, vars: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

/** "EGP 2,795,000" / "٢٬٧٩٥٬٠٠٠ ج.م"; a missing price reads "Price on request", never "EGP —". */
export function formatPrice(n: number | null | undefined, locale: Locale) {
  if (n == null) return locale === "ar" ? "السعر عند الطلب" : "Price on request";
  const fmt = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 0 });
  return locale === "ar" ? `${fmt.format(n)} ج.م` : `EGP ${fmt.format(n)}`;
}

const en = {
  latest: "Latest",
  home: "Home", projects: "Projects", developers: "Developers", about: "About us", contact: "Contact us",
  talkToAdvisor: "Talk to an advisor", switchLang: "عربي",
  area: "Area", anyArea: "All areas", propertyType: "Property type", anyType: "Any type",
  developer: "Developer", anyDeveloper: "All developers", search: "Search", apply: "Apply",
  searchPlaceholder: "Project or developer name",
  browseByArea: "Browse by area", allAreas: "All areas",
  featuredProjects: "Featured projects", selectedThisSeason: "Selected this season", viewAllProjects: "View all projects",
  devsKicker: "Developers", devsTitle: "The names behind the buildings",
  devsBody: "Every developer we list is reviewed for delivery record before their projects reach you.",
  allDevelopers: "All developers", projectsCount: "projects",
  aboutKicker: "About Dose", ctaTitle: "Not sure where to start?", ctaAsk: "Ask us.",
  bookCall: "Book a call", sendMessage: "Send a message",
  explore: "Explore", follow: "Follow", rights: "All rights reserved.",
  startingFrom: "Starting from", downPayment: "Down payment", installments: "Installments", years: "yrs",
  all: "All", status_new_launch: "New launch", status_under_construction: "Under construction", status_ready: "Ready to move",
  showing: "Showing", of: "of", noProjects: "No projects match these filters yet.",
  gridView: "Grid", mapView: "Map", viewMode: "View", onMap: "on the map", noPins: "None of these projects has a map location yet.", viewProject: "View project",
  mapInView: "Projects on the map", mapCount: "{n} projects", mapCountOne: "1 project", mapSatellite: "Satellite", mapStreets: "Street map",
  mapDraw: "Draw an area", mapFinish: "Done", mapClear: "Clear area", mapDrawHelp: "Click on the map to mark the corners of the area. Click the first point again, or Done, to finish.",
  mapNone: "No projects in this part of the map. Zoom out or move the map.",
  openGallery: "Open photo", photoOf: "Photo", closeGallery: "Close", prevPhoto: "Previous photo", nextPhoto: "Next photo", morePhotos: "more",
  share: "Share", copyLink: "Copy link", linkCopied: "Link copied", shareWhatsApp: "Share on WhatsApp",
  projectsIntro: "Every project here is reviewed by our advisors. Filter by area, developer or budget, then talk to us about the ones that fit.",
  cantFind: "Can't find the right fit?", cantFindBody: "Tell us your budget and area. An advisor will shortlist projects for you.",
  by: "by", delivery: "Delivery", landArea: "Land area", acres: "acres", unitTypes: "Unit types", upTo: "Up to", from: "From",
  overview: "Overview", unitsPrices: "Units & prices", paymentPlans: "Payment plans", amenities: "Amenities", location: "Location",
  partnerDetails: "Partner details", unitType: "Unit type", bedrooms: "Bedrooms", size: "Size",
  pricesNote: "Prices are indicative and set by the developer. Confirm current availability with an advisor.",
  down: "down", over: "over", brochure: "Download brochure", masterPlan: "Master plan", photos: "photos",
  partnersOnly: "Partners only", partnersTitle: "Full pricing, availability and documents",
  partnersBody: "Signed-in partners see the live price list, unit inventory, commission terms and the developer's documents.",
  partnerSignIn: "Partner sign in", openInDashboard: "Open in dashboard",
  unitsAvailable: "Units available", pricePerM2: "Price per m²", commission: "Commission", documents: "Documents",
  allByDeveloper: "All projects by this developer", similar: "Similar projects",
  interested: "Interested in this project?", leaveNumber: "Leave your number and an advisor will call you back.",
  fullName: "Full name", phone: "Phone number", email: "Email", message: "Message", bestTime: "Best time to call",
  morning: "Morning", afternoon: "Afternoon", evening: "Evening", any: "Any",
  requestCall: "Request a call", whatsapp: "WhatsApp", call: "Call",
  thanks: "Thank you. An advisor will contact you shortly.", formError: "Please enter your name and phone number.", formCheck: "Please wait for the security check under the form to finish, then send again.", formFail: "Sorry, we couldn't send that. Please try again in a few minutes, or call or WhatsApp us.", formLang: "en",
  pageAwaitingDesign: "This page is ready for its design.",
  contactTitle: "Contact us", contactBody: "Send us a message and an advisor will get back to you.", send: "Send",
  searchDevelopers: "Developer name", noDevelopers: "No developers match this search.",
  developerProjects: "Projects", noDeveloperProjects: "No published projects from this developer yet.",
  areas: "Areas", address: "Address", hours: "Opening hours", visitUs: "Visit our office", directions: "Get directions",
  reachUs: "Reach us directly", ourStory: "Our story", valuesKicker: "Our approach", teamKicker: "Team",
  prevPage: "Previous page", nextPage: "Next page", pagination: "Pagination",
  notFoundTitle: "We couldn't find that page.", notFoundBody: "The link may be old, or the project may no longer be listed.",
  backHome: "Back to home", browseProjects: "Browse projects",
  errorTitle: "Something went wrong on our side.", errorBody: "Please try again. If it keeps happening, call or message us.",
  tryAgain: "Try again",
  sizesFrom: "Sizes from", cashDiscount: "Cash discount", upToPct: "Up to {n}", cashBadge: "Up to {n} off for cash",
  moreUnits: "+ {n} more units in the full price list", moreUnitsOne: "+ 1 more unit in the full price list",
  sampleUnits: "A sample of the available units.",
  getPriceList: "Send me the full price list", priceListTitle: "Get the full price list",
  priceListBody: "Every unit with its size, price and floor, all payment plans, the exact cash discount and the fees: sent to you on WhatsApp by an advisor, free.",
  priceListItems: "Every available unit and price|All payment plans and offers|The exact cash discount|Maintenance, club and parking fees|Floor plans and brochure",
  priceListMsg: "Please send me the full price list.", waPriceList: "Hello, please send me the full price list of {p}.",
  metaDev: "Projects by {name} in Egypt: prices, payment plans and delivery dates, with advice from Dose Investment.",
  metaHomeTitle: "Dose Investment · Real estate investment in Egypt", metaHomeDesc: "Compare new projects in New Capital, New Cairo, Sheikh Zayed, 6th of October and the coast: prices, payment plans and delivery dates, with advice from our team.",
  autoAbout: "{p} is {status} project by {dev} in {place}.", autoPrice: " Units start from {price}.",
  autoPlan: " Down payment from {down} with installments up to {years}.", autoAsk: " Ask us for the full price list and the latest offers.",
  statusWord_ready: "a ready-to-move", statusWord_under_construction: "an under-construction", statusWord_new_launch: "a newly launched",
  // Redesign, step 1: header, phone menu, footer, contact buttons, form states
  bookCallFree: "Book a call · free", tagline: "Real estate investment advisory in Egypt.",
  openMenu: "Open menu", closeMenu: "Close menu", menu: "Menu", mainNav: "Main", homeLink: "Dose Investment, home",
  whatsappUs: "WhatsApp us", callNow: "Call now", privacy: "Privacy",
  countryCode: "Country code", mobileWa: "Mobile (WhatsApp)", yourName: "Your name",
  errName: "Please write your name.", errPhone: "Please enter a mobile number we can WhatsApp.",
  waitingCheck: "Waiting for the security check", sending: "Sending…",
  sendFailed: "We couldn't send that. Your details are still here: try again, or reach us directly.",
  checkFailed: "The security check didn't finish. Please wait a moment for it under the form, then press the button again.",
  neverShare: "We never share your number.", thanksTitle: "Thank you", thanksBody: "An advisor will contact you shortly, usually within the hour on WhatsApp during working hours.",
  // Redesign, step 2: Home page
  hKicker: "Real estate investment advisory", hTitle: "Find the right property,", hAccent: "in the right dose.",
  hSub: "Compare new projects in New Capital, New Cairo, Sheikh Zayed, 6th of October and the coast: prices, payment plans and delivery dates, with advice from our team.",
  findProject: "Find a project", budgetLabel: "Budget",
  destKicker: "Destinations", destTitle: "Choose your", destAccent: "destination.", destHint: "Hover or tap a panel", exploreProjects: "Explore projects",
  numbersLabel: "Dose in numbers", nProjectsCompared: "Projects compared on Dose", nDevelopersDb: "Developers in our database",
  whyKicker: "Why Dose", whyTitle: "Advice first.", whyAccent: "Listings second.",
  whyQuote: "We are paid by developers only when you buy, so our advice costs you nothing.", whyQuoteBy: "Dose Investment · Our promise",
  why1t: "Side-by-side comparison", why1b: "Projects compared on price, payment plan and delivery date, so you see the whole market, not one brochure.",
  why2t: "The real cost of every plan", why2b: "Down payment, instalments, maintenance and club fees spelled out before you sign anything.",
  why3t: "Developers reviewed first", why3b: "Every developer we list is checked for its delivery record before its projects reach you.",
  featKicker: "Selected this season", featTitle: "Projects worth a", featAccent: "closer look.", viewAllN: "View all {n} projects", downWord: "down",
  asKicker: "Your shortlist", asTitle: "Not sure where to start?", asAccent: "Answer three questions.",
  asBody: "Tell us what you need, and an advisor sends you the three projects that fit it best, with their real prices and payment plans. No obligation.",
  asStep: "Step {n} of 3", asQ1: "What are you looking for?", asQ2: "Where would you like it?", asQ3: "What is your budget?",
  asGoals: "A home to live in|An investment|A holiday home|Commercial, office or clinic", asNotSure: "Not sure yet",
  asReady: "Your shortlist is ready to prepare", asIn: " in {a}", asOpen: ", area still open", asBudget: ", budget {b}. Where should we send your three best matches?",
  asSend: "Send me my shortlist", asRestart: "Start again", asBack: "Back", asMsg: "Shortlist request: {s}",
  pKicker: "Our valued partners", pTitle: "The names", pAccent: "behind the buildings.",
  pBody: "We work side by side with Egypt’s developers, so you get their real prices, their real offers and their real delivery record, from one advisor.",
  pProjects: "Projects compared", pDestinations: "Destinations covered", pPartner: "Partner {n}", pOnDose: "On Dose", pViewProjects: "View their projects", pAllN: "All {n} developers",
  ctaPriceTitle: "Get the full price list", ctaPriceAccent: "for any project.",
  ctaPriceBody: "Every available unit, every payment plan, the exact cash discount and the fees nobody mentions. Sent to your WhatsApp.",
  // Redesign, step 2: Projects page
  collKicker: "The collection", collTitle: "Every project we’d", collAccent: "put our name to.",
  collSub: "From EGP 3 million to 124 million. Filter by area and budget, or let an advisor shortlist three for you.",
  statProjects: "Projects", statDevelopers: "Developers", statDestinations: "Destinations",
  destTabs: "Destination", filterProjects: "Filter projects", nProjects: "{n} projects", dosePick: "Dose pick", byDev: "by {d}",
  fromLabel: "From", priceLabel: "Price", onRequest: "On request", sizesLabel: "Sizes", planLabel: "Plan",
  advKicker: "Not sure yet?", advTitle: "Tell us your budget. We shortlist", advAccent: "three", advEnd: "for you.",
  showingOf: "Showing {a} of {b}", loadMore: "Load more projects", removeFilter: "Remove filter", searchFor: "Search: {q}",
  // Developers page
  devKicker: "The developers", devT1: "The names behind", devT2: "every address.",
  devSub: "{n}. We check each one’s delivery record before we put their projects in front of you.",
  devSearch: "Search a developer or a project", picksT1: "Our picks", picksT2: "this season", picksBy: "Chosen by our advisors",
  devCount: "{n} developers", devCountOne: "1 developer", viewWord: "View", projWord: "Projects", letterFilter: "First letter",
  devCtaKicker: "Before you sign", devCtaT1: "Considering a developer we don’t list?", devCtaT2: "Ask us about their record.",
  nProjects1: "1 project", nProjectsN: "{n} projects", loadMoreDevs: "Load more developers",
  // Developer page
  reviewedBadge: "Dose reviewed", statWithUs: "Projects with us", statDests: "Destinations", statFounded: "Founded", statChairman: "Chairman",
  trackKicker: "Track record", trackT1: "Everything they’ve", trackT2: "built and are building", legendDone: "Delivered",
  deliveredReady: "Delivered · Ready to move", availT1: "Available", availT2: "through Dose", allNProjects: "All {n}",
  devCtaQ: "Considering a {d} project?", devCtaA: "We’ll compare them all for you.",
  // About page
  abKicker: "About Dose Investment", abWhyKicker: "Why “Dose”", abWhyT1: "The right amount,", abWhyT2: "nothing more.",
  abLead: "Too many options and you freeze. Too few and you overpay. We give you the right dose: the three projects that fit your budget, your timing and your family, and the honest reasons why.",
  abYears: "Years in the Egyptian market",
  howKicker: "How we work", howT1: "Four steps,", howT2: "one advisor.", howSub: "The same person stays with you from the first call to the keys.",
  step1T: "We listen", step1D: "Your budget, your timing, cash or instalments, and who the home is for.",
  step2T: "We shortlist", step2D: "Three projects that fit, with real prices, payment plans and delivery dates.",
  step3T: "We visit with you", step3D: "Site visits and side-by-side comparison, so you see the difference yourself.",
  step4T: "We stay after", step4D: "Contract, payments and handover. You keep the same advisor throughout.",
  prKicker: "What we stand by", prT1: "Three promises", prT2: "we keep.",
  pr1T: "Advice first, listings second", pr1D: "We start from what you need, not from what we have to sell this month.",
  pr2T: "Every developer is reviewed", pr2D: "Delivery record, build quality and contracts, checked before we show you a project.",
  pr3T: "We’ll tell you when to wait", pr3D: "If the right unit isn’t on the market yet, we say so, and we keep looking.",
  ckKicker: "The Dose checklist", ckT1: "Six questions", ckT2: "we ask before you sign.", ckSub: "Hover or tap a card to see why each one matters.",
  ckWhy: "Why it matters", ckCheck: "We check this for you.",
  ck1Q: "Who really owns the land?", ck1A: "Some projects are sold before the land is fully paid for or licensed. We check the ownership and permits before a project reaches you.",
  ck2Q: "What happens if delivery is late?", ck2A: "Every contract handles delays differently. We read the delay and compensation clauses with you, line by line.",
  ck3Q: "What will it really cost?", ck3A: "Maintenance deposits, club fees, parking and finishing can add a lot. We give you the full number, not just the unit price.",
  ck4Q: "Is the price fair for this area?", ck4A: "We compare the price per square metre with similar projects nearby, so you know if you are paying a premium and why.",
  ck5Q: "Can you resell before delivery?", ck5A: "Some developers restrict or charge for resale. We tell you the rules before you commit.",
  ck6Q: "Is the cash discount worth it?", ck6A: "We compare paying cash with the instalment plan, so you can see what the discount really saves you.",
  mapKicker: "Where we advise", mapT1: "From the Capital", mapT2: "to the sea.", mapSub: "Choose a destination on the map to see what we cover there.",
  mapCover: "Projects we cover here", mapAll: "See all in {d}", mapSea: "Mediterranean Sea", mapGulf: "Gulf of Suez", mapNile: "The Nile", mapCairo: "Cairo",
  mapLabel: "Map of Dose destinations in northern Egypt", destNone: "New projects here are coming soon. Ask your advisor.",
  abCtaT1: "Start with a conversation.", abCtaT2: "We’ll do the measuring.",
  // Project page
  factPrice: "Starting price", factPlan: "Payment plan", readyNow: "Ready now", allPhotos: "All photos",
  unitsT1: "Units &", unitsT2: "prices", pricesChange: "Prices change often. We send you today’s list.",
  gateTitle: "More units, floors and today’s offers", unitCol: "Unit", sizeCol: "Size", priceCol: "Price", planCol: "Plan",
  payT1: "What you’d", payT2: "really pay", basedOn: "Based on the starting unit · {p} · {d} down · {y}",
  monthly: "Monthly", quarterly: "Quarterly", eachMonth: "Each month · {n} months", eachQuarter: "Each quarter · {n} payments",
  askAdvisor: "Ask your advisor", payNote: "An estimate before maintenance and club fees. Your advisor sends the exact schedule.", payFreq: "Show instalments",
  locT1: "The", locT2: "location", nearbyLabel: "Nearby", openMaps: "Open in Google Maps",
  theDeveloper: "The developer", allTheirProjects: "All their projects",
  consultKicker: "Private consultation", consultTitle: "Talk to an advisor about", consultNote: "Free · No obligation · We reply within the hour",
  simT1: "You may also", simT2: "consider", allAreaProjects: "All {a} projects", downShort: "down",
  partnerLine: "Partner? Sign in for live availability and documents.", amenitiesT1: "Life at", pageSections: "On this page",
};
export type Dict = typeof en;

const ar: Dict = {
  latest: "الأحدث",
  home: "الرئيسية", projects: "المشروعات", developers: "المطورون", about: "من نحن", contact: "تواصل معنا",
  talkToAdvisor: "تحدث مع مستشار", switchLang: "English",
  area: "المنطقة", anyArea: "كل المناطق", propertyType: "نوع العقار", anyType: "أي نوع",
  developer: "المطور", anyDeveloper: "كل المطورين", search: "بحث", apply: "تطبيق",
  searchPlaceholder: "اسم المشروع أو المطور",
  browseByArea: "تصفح حسب المنطقة", allAreas: "كل المناطق",
  featuredProjects: "مشروعات مميزة", selectedThisSeason: "مختارات هذا الموسم", viewAllProjects: "كل المشروعات",
  devsKicker: "المطورون", devsTitle: "الأسماء وراء المباني",
  devsBody: "نراجع سجل التسليم لكل مطور قبل أن تصل مشروعاته إليك.",
  allDevelopers: "كل المطورين", projectsCount: "مشروعات",
  aboutKicker: "عن دوز", ctaTitle: "لا تعرف من أين تبدأ؟", ctaAsk: "اسألنا.",
  bookCall: "احجز مكالمة", sendMessage: "أرسل رسالة",
  explore: "استكشف", follow: "تابعنا", rights: "جميع الحقوق محفوظة.",
  startingFrom: "يبدأ من", downPayment: "المقدم", installments: "التقسيط", years: "سنوات",
  all: "الكل", status_new_launch: "إطلاق جديد", status_under_construction: "تحت الإنشاء", status_ready: "استلام فوري",
  showing: "عرض", of: "من", noProjects: "لا توجد مشروعات مطابقة حالياً.",
  gridView: "شبكة", mapView: "خريطة", viewMode: "طريقة العرض", onMap: "على الخريطة", noPins: "لا يوجد موقع على الخريطة لأي من هذه المشروعات حتى الآن.", viewProject: "عرض المشروع",
  mapInView: "المشروعات على الخريطة", mapCount: "المشروعات: {n}", mapCountOne: "مشروع واحد", mapSatellite: "قمر صناعي", mapStreets: "خريطة الشوارع",
  mapDraw: "حدد منطقة", mapFinish: "تم", mapClear: "إلغاء التحديد", mapDrawHelp: "اضغط على الخريطة لتحديد أركان المنطقة. اضغط على النقطة الأولى مرة أخرى أو «تم» للإنهاء.",
  mapNone: "لا توجد مشروعات في هذا الجزء من الخريطة. صغّر الخريطة أو حرّكها.",
  openGallery: "افتح الصورة", photoOf: "صورة", closeGallery: "إغلاق", prevPhoto: "الصورة السابقة", nextPhoto: "الصورة التالية", morePhotos: "المزيد",
  share: "مشاركة", copyLink: "نسخ الرابط", linkCopied: "تم نسخ الرابط", shareWhatsApp: "مشاركة عبر واتساب",
  projectsIntro: "كل مشروع هنا راجعه مستشارونا. صفِّ حسب المنطقة أو المطور أو الميزانية، ثم تحدث معنا عن المناسب لك.",
  cantFind: "لم تجد ما يناسبك؟", cantFindBody: "أخبرنا بميزانيتك والمنطقة، وسيختار لك مستشار المشروعات المناسبة.",
  by: "من", delivery: "التسليم", landArea: "مساحة الأرض", acres: "فدان", unitTypes: "أنواع الوحدات", upTo: "حتى", from: "من",
  overview: "نظرة عامة", unitsPrices: "الوحدات والأسعار", paymentPlans: "خطط السداد", amenities: "المرافق", location: "الموقع",
  partnerDetails: "تفاصيل الشركاء", unitType: "نوع الوحدة", bedrooms: "غرف النوم", size: "المساحة",
  pricesNote: "الأسعار استرشادية ويحددها المطور. تأكد من التوفر الحالي مع مستشار.",
  down: "مقدم", over: "على", brochure: "تحميل الكتيب", masterPlan: "المخطط العام", photos: "صورة",
  partnersOnly: "للشركاء فقط", partnersTitle: "الأسعار الكاملة والتوفر والمستندات",
  partnersBody: "يرى الشركاء المسجلون قائمة الأسعار المحدثة والوحدات المتاحة وشروط العمولة ومستندات المطور.",
  partnerSignIn: "دخول الشركاء", openInDashboard: "افتح في لوحة الشركاء",
  unitsAvailable: "الوحدات المتاحة", pricePerM2: "سعر المتر", commission: "العمولة", documents: "المستندات",
  allByDeveloper: "كل مشروعات هذا المطور", similar: "مشروعات مشابهة",
  interested: "مهتم بهذا المشروع؟", leaveNumber: "اترك رقمك وسيتصل بك مستشار.",
  fullName: "الاسم الكامل", phone: "رقم الهاتف", email: "البريد الإلكتروني", message: "الرسالة", bestTime: "أفضل وقت للاتصال",
  morning: "صباحاً", afternoon: "ظهراً", evening: "مساءً", any: "أي",
  requestCall: "اطلب مكالمة", whatsapp: "واتساب", call: "اتصال",
  thanks: "شكراً لك. سيتواصل معك مستشار قريباً.", formError: "من فضلك أدخل الاسم ورقم الهاتف.", formCheck: "من فضلك انتظر حتى يكتمل التحقق الأمني أسفل النموذج، ثم أرسل مرة أخرى.", formFail: "عذراً، لم نتمكن من الإرسال. حاول مرة أخرى بعد دقائق، أو تواصل معنا هاتفياً أو عبر واتساب.", formLang: "ar",
  pageAwaitingDesign: "هذه الصفحة جاهزة لتصميمها.",
  contactTitle: "تواصل معنا", contactBody: "أرسل لنا رسالة وسيرد عليك أحد مستشارينا.", send: "إرسال",
  searchDevelopers: "اسم المطور", noDevelopers: "لا يوجد مطورون مطابقون لهذا البحث.",
  developerProjects: "المشروعات", noDeveloperProjects: "لا توجد مشروعات منشورة لهذا المطور حالياً.",
  areas: "المناطق", address: "العنوان", hours: "مواعيد العمل", visitUs: "زر مكتبنا", directions: "الاتجاهات",
  reachUs: "تواصل معنا مباشرة", ourStory: "قصتنا", valuesKicker: "منهجنا", teamKicker: "الفريق",
  prevPage: "الصفحة السابقة", nextPage: "الصفحة التالية", pagination: "التنقل بين الصفحات",
  notFoundTitle: "لم نجد هذه الصفحة.", notFoundBody: "ربما الرابط قديم، أو لم يعد المشروع معروضاً.",
  backHome: "العودة للرئيسية", browseProjects: "تصفح المشروعات",
  errorTitle: "حدث خطأ من جهتنا.", errorBody: "من فضلك حاول مرة أخرى. إذا تكرر الأمر، اتصل بنا أو راسلنا.",
  tryAgain: "حاول مرة أخرى",
  sizesFrom: "المساحات من", cashDiscount: "خصم الكاش", upToPct: "حتى {n}", cashBadge: "خصم حتى {n} للكاش",
  moreUnits: "+ {n} {w} في قائمة الأسعار الكاملة", moreUnitsOne: "+ وحدة أخرى في قائمة الأسعار الكاملة",
  sampleUnits: "نماذج من الوحدات المتاحة.",
  getPriceList: "أرسلوا لي قائمة الأسعار الكاملة", priceListTitle: "احصل على قائمة الأسعار الكاملة",
  priceListBody: "كل الوحدات بمساحاتها وأسعارها وأدوارها، وكل خطط السداد، وخصم الكاش بالضبط والمصاريف: يرسلها لك مستشار على واتساب مجاناً.",
  priceListItems: "كل الوحدات المتاحة وأسعارها|كل خطط السداد والعروض|خصم الكاش بالضبط|مصاريف الصيانة والنادي والجراج|المساقط والبروشور",
  priceListMsg: "من فضلكم أرسلوا لي قائمة الأسعار الكاملة.", waPriceList: "مرحباً، من فضلكم أرسلوا لي قائمة الأسعار الكاملة لمشروع {p}.",
  metaDev: "مشروعات {name} في مصر: الأسعار وخطط السداد ومواعيد الاستلام، مع نصيحة دوز للاستثمار العقاري.",
  metaHomeTitle: "دوز للاستثمار العقاري · استثمار عقاري في مصر", metaHomeDesc: "قارن المشروعات الجديدة في العاصمة الإدارية والقاهرة الجديدة والشيخ زايد وأكتوبر والساحل: الأسعار وخطط السداد ومواعيد الاستلام، مع نصيحة فريقنا.",
  autoAbout: "{p} مشروع {status} من {dev} في {place}.", autoPrice: " تبدأ أسعار الوحدات من {price}.",
  autoPlan: " مقدم من {down} وتقسيط حتى {years}.", autoAsk: " اطلب منا قائمة الأسعار الكاملة وأحدث العروض.",
  statusWord_ready: "جاهز للسكن", statusWord_under_construction: "تحت الإنشاء", statusWord_new_launch: "جديد",
  bookCallFree: "احجز مكالمة · مجانًا", tagline: "استشارات الاستثمار العقاري في مصر.",
  openMenu: "فتح القائمة", closeMenu: "إغلاق القائمة", menu: "القائمة", mainNav: "القائمة الرئيسية", homeLink: "الصفحة الرئيسية لدوز للاستثمار",
  whatsappUs: "راسلنا واتساب", callNow: "اتصل الآن", privacy: "الخصوصية",
  countryCode: "كود الدولة", mobileWa: "الموبايل (واتساب)", yourName: "اسمك",
  errName: "من فضلك اكتب اسمك.", errPhone: "من فضلك اكتب رقم موبايل نستطيع مراسلته على واتساب.",
  waitingCheck: "في انتظار التحقق الأمني", sending: "جارٍ الإرسال…",
  sendFailed: "لم نتمكن من الإرسال. بياناتك ما زالت هنا: حاول مرة أخرى، أو تواصل معنا مباشرة.",
  checkFailed: "لم يكتمل التحقق الأمني. انتظر لحظة حتى يظهر أسفل النموذج، ثم اضغط الزر مرة أخرى.",
  neverShare: "لا نشارك رقمك مع أي جهة.", thanksTitle: "شكرًا لك", thanksBody: "سيتواصل معك مستشار قريبًا، غالبًا خلال ساعة على واتساب في مواعيد العمل.",
  hKicker: "استشارات الاستثمار العقاري", hTitle: "اعثر على العقار المناسب،", hAccent: "بالجرعة المناسبة.",
  hSub: "قارن المشروعات الجديدة في العاصمة الإدارية والقاهرة الجديدة والشيخ زايد وأكتوبر والساحل: الأسعار وخطط السداد ومواعيد الاستلام، مع نصيحة فريقنا.",
  findProject: "ابحث عن مشروع", budgetLabel: "الميزانية",
  destKicker: "الوجهات", destTitle: "اختر", destAccent: "وجهتك.", destHint: "مرّر أو اضغط على أي لوحة", exploreProjects: "استكشف المشروعات",
  numbersLabel: "دوز بالأرقام", nProjectsCompared: "مشروعًا نقارنها لك", nDevelopersDb: "مطوّرًا في قاعدة بياناتنا",
  whyKicker: "لماذا دوز", whyTitle: "النصيحة أولًا.", whyAccent: "ثم الوحدات.",
  whyQuote: "يدفع لنا المطوّر فقط عندما تشتري، لذلك نصيحتنا لا تكلّفك شيئًا.", whyQuoteBy: "دوز للاستثمار · وعدنا",
  why1t: "مقارنة جنبًا إلى جنب", why1b: "نقارن المشروعات بالسعر وخطة السداد وموعد الاستلام، لترى السوق كله لا كتيّب مطوّر واحد.",
  why2t: "التكلفة الحقيقية لكل خطة", why2b: "المقدّم والأقساط والصيانة ورسوم النادي، بوضوح قبل أن توقّع أي شيء.",
  why3t: "مطوّرون نراجعهم أولًا", why3b: "نراجع سجل التسليم لكل مطوّر قبل أن تصل مشروعاته إليك.",
  featKicker: "مختارات هذا الموسم", featTitle: "مشروعات تستحق", featAccent: "نظرة أقرب.", viewAllN: "كل المشروعات الـ{n}", downWord: "مقدّم",
  asKicker: "ترشيحاتك", asTitle: "لا تعرف من أين تبدأ؟", asAccent: "أجب عن ثلاثة أسئلة.",
  asBody: "أخبرنا بما تحتاجه، وسيرسل لك مستشارنا أنسب ثلاثة مشروعات بأسعارها الحقيقية وخطط سدادها. دون أي التزام.",
  asStep: "الخطوة {n} من ٣", asQ1: "عمّ تبحث؟", asQ2: "أين تفضّل أن يكون؟", asQ3: "ما ميزانيتك؟",
  asGoals: "منزل للسكن|استثمار|بيت للعطلات|محل أو مكتب أو عيادة", asNotSure: "لم أحدد بعد",
  asReady: "ترشيحاتك جاهزة للإعداد", asIn: " في {a}", asOpen: "، والمنطقة مفتوحة", asBudget: "، بميزانية {b}. أين نرسل لك أفضل ثلاثة ترشيحات؟",
  asSend: "أرسل لي ترشيحاتي", asRestart: "ابدأ من جديد", asBack: "رجوع", asMsg: "طلب ترشيحات: {s}",
  pKicker: "شركاؤنا", pTitle: "الأسماء", pAccent: "وراء المباني.",
  pBody: "نعمل جنبًا إلى جنب مع مطوّري مصر، لتحصل على أسعارهم الحقيقية وعروضهم الحقيقية وسجل تسليمهم الحقيقي، من مستشار واحد.",
  pProjects: "مشروعًا نقارنها", pDestinations: "وجهات نغطيها", pPartner: "شريك {n}", pOnDose: "على دوز", pViewProjects: "شاهد مشروعاتهم", pAllN: "كل المطوّرين الـ{n}",
  ctaPriceTitle: "احصل على قائمة الأسعار الكاملة", ctaPriceAccent: "لأي مشروع.",
  ctaPriceBody: "كل وحدة متاحة، وكل خطة سداد، وخصم الكاش الدقيق، والرسوم التي لا يذكرها أحد. تصلك على واتساب.",
  collKicker: "المجموعة", collTitle: "كل مشروع", collAccent: "نضع عليه اسمنا.",
  collSub: "من ٣ ملايين إلى ١٢٤ مليون جنيه. صفِّ حسب المنطقة والميزانية، أو دع مستشارًا يرشّح لك ثلاثة.",
  statProjects: "مشروعًا", statDevelopers: "مطوّرًا", statDestinations: "وجهات",
  destTabs: "الوجهات", filterProjects: "تصفية المشروعات", nProjects: "{n} مشروعًا", dosePick: "اختيار دوز", byDev: "{d}",
  fromLabel: "يبدأ من", priceLabel: "السعر", onRequest: "عند الطلب", sizesLabel: "المساحات", planLabel: "الخطة",
  advKicker: "لم تقرر بعد؟", advTitle: "أخبرنا بميزانيتك، ونرشّح لك", advAccent: "ثلاثة", advEnd: "مشروعات.",
  showingOf: "عرض {a} من {b}", loadMore: "عرض المزيد من المشروعات", removeFilter: "إزالة التصفية", searchFor: "بحث: {q}",
  // صفحة المطوّرين
  devKicker: "المطوّرون", devT1: "الأسماء وراء", devT2: "كل عنوان.",
  devSub: "{n}. نراجع سجل التسليم لكل مطوّر قبل أن نعرض عليك مشروعاته.",
  devSearch: "ابحث عن مطوّر أو مشروع", picksT1: "اختياراتنا", picksT2: "هذا الموسم", picksBy: "يختارها مستشارونا",
  devCount: "{n} مطوّرًا", devCountOne: "مطوّر واحد", viewWord: "عرض", projWord: "المشروعات", letterFilter: "الحرف الأول",
  devCtaKicker: "قبل أن توقّع", devCtaT1: "تفكر في مطوّر غير موجود لدينا؟", devCtaT2: "اسألنا عن سجله.",
  nProjects1: "مشروع واحد", nProjectsN: "{n} مشروعات", loadMoreDevs: "عرض المزيد من المطوّرين",
  // صفحة المطوّر
  reviewedBadge: "راجعته دوز", statWithUs: "مشروعات معنا", statDests: "وجهات", statFounded: "سنة التأسيس", statChairman: "رئيس مجلس الإدارة",
  trackKicker: "سجل الأعمال", trackT1: "كل ما", trackT2: "بنوه وما يبنونه الآن", legendDone: "تم التسليم",
  deliveredReady: "تم التسليم · استلام فوري", availT1: "متاح", availT2: "عبر دوز", allNProjects: "عرض {n}",
  devCtaQ: "تفكر في مشروع من {d}؟", devCtaA: "سنقارنها كلها لك.",
  // صفحة من نحن
  abKicker: "عن دوز للاستثمار", abWhyKicker: "لماذا «دوز»", abWhyT1: "القدر المناسب،", abWhyT2: "لا أكثر.",
  abLead: "كثرة الخيارات تربكك، وقلّتها تجعلك تدفع أكثر. نحن نعطيك الجرعة المناسبة: ثلاثة مشروعات تناسب ميزانيتك وتوقيتك وعائلتك، مع أسباب صادقة.",
  abYears: "سنوات في السوق المصري",
  howKicker: "كيف نعمل", howT1: "أربع خطوات،", howT2: "ومستشار واحد.", howSub: "الشخص نفسه يبقى معك من أول مكالمة حتى استلام المفاتيح.",
  step1T: "نستمع", step1D: "ميزانيتك وتوقيتك، كاش أم تقسيط، ولمن هذا البيت.",
  step2T: "نرشّح", step2D: "ثلاثة مشروعات مناسبة، بأسعار حقيقية وخطط سداد ومواعيد استلام.",
  step3T: "نزور معك", step3D: "زيارات للمواقع ومقارنة جنبًا إلى جنب، لترى الفرق بنفسك.",
  step4T: "نبقى معك بعدها", step4D: "العقد والمدفوعات والاستلام، مع المستشار نفسه طوال الطريق.",
  prKicker: "ما نلتزم به", prT1: "ثلاثة وعود", prT2: "نحافظ عليها.",
  pr1T: "النصيحة أولًا، ثم الوحدات", pr1D: "نبدأ مما تحتاجه أنت، لا مما علينا بيعه هذا الشهر.",
  pr2T: "كل مطوّر نراجعه", pr2D: "سجل التسليم وجودة البناء والعقود، نراجعها قبل أن نعرض عليك أي مشروع.",
  pr3T: "سنقول لك متى تنتظر", pr3D: "إن لم تكن الوحدة المناسبة متاحة بعد، نخبرك بذلك ونواصل البحث.",
  ckKicker: "قائمة دوز", ckT1: "ستة أسئلة", ckT2: "نسألها قبل أن توقّع.", ckSub: "مرّر أو اضغط على البطاقة لترى أهمية كل سؤال.",
  ckWhy: "لماذا يهم", ckCheck: "نتحقق من هذا نيابةً عنك.",
  ck1Q: "من يملك الأرض فعلًا؟", ck1A: "بعض المشروعات تُباع قبل سداد ثمن الأرض أو ترخيصها. نتحقق من الملكية والتراخيص قبل أن يصل إليك أي مشروع.",
  ck2Q: "ماذا لو تأخر الاستلام؟", ck2A: "كل عقد يتعامل مع التأخير بطريقة مختلفة. نقرأ معك بنود التأخير والتعويض سطرًا بسطر.",
  ck3Q: "كم ستكلّف فعلًا؟", ck3A: "وديعة الصيانة ورسوم النادي والجراج والتشطيب قد تضيف الكثير. نعطيك الرقم الكامل، لا سعر الوحدة فقط.",
  ck4Q: "هل السعر عادل لهذه المنطقة؟", ck4A: "نقارن سعر المتر بمشروعات مشابهة قريبة، لتعرف إن كنت تدفع زيادة ولماذا.",
  ck5Q: "هل يمكنك إعادة البيع قبل الاستلام؟", ck5A: "بعض المطوّرين يقيّدون إعادة البيع أو يفرضون عليها رسومًا. نخبرك بالقواعد قبل أن تلتزم.",
  ck6Q: "هل يستحق خصم الكاش؟", ck6A: "نقارن الدفع كاش بخطة التقسيط، لترى كم يوفّر لك الخصم فعلًا.",
  mapKicker: "أين نقدّم الاستشارة", mapT1: "من العاصمة", mapT2: "إلى البحر.", mapSub: "اختر وجهة على الخريطة لترى ما نغطيه هناك.",
  mapCover: "مشروعات نغطيها هنا", mapAll: "كل مشروعات {d}", mapSea: "البحر المتوسط", mapGulf: "خليج السويس", mapNile: "النيل", mapCairo: "القاهرة",
  mapLabel: "خريطة وجهات دوز في شمال مصر", destNone: "مشروعات جديدة هنا قريبًا. اسأل مستشارك.",
  abCtaT1: "ابدأ بمحادثة.", abCtaT2: "ونحن نتولى القياس.",
  // صفحة المشروع
  factPrice: "السعر يبدأ من", factPlan: "خطة السداد", readyNow: "جاهز الآن", allPhotos: "كل الصور",
  unitsT1: "الوحدات و", unitsT2: "الأسعار", pricesChange: "الأسعار تتغير باستمرار. نرسل لك قائمة اليوم.",
  gateTitle: "وحدات وأدوار أخرى وعروض اليوم", unitCol: "الوحدة", sizeCol: "المساحة", priceCol: "السعر", planCol: "الخطة",
  payT1: "ما ستدفعه", payT2: "فعلًا", basedOn: "على أساس أقل وحدة سعرًا · {p} · مقدم {d} · {y}",
  monthly: "شهري", quarterly: "ربع سنوي", eachMonth: "كل شهر · {n} شهرًا", eachQuarter: "كل ثلاثة أشهر · {n} قسطًا",
  askAdvisor: "اسأل مستشارك", payNote: "تقدير قبل رسوم الصيانة والنادي. يرسل لك مستشارك الجدول الدقيق.", payFreq: "عرض الأقساط",
  locT1: "", locT2: "الموقع", nearbyLabel: "بالقرب من المشروع", openMaps: "افتح في خرائط جوجل",
  theDeveloper: "المطوّر", allTheirProjects: "كل مشروعاتهم",
  consultKicker: "استشارة خاصة", consultTitle: "تحدّث مع مستشار عن", consultNote: "مجانًا · بلا أي التزام · نرد خلال ساعة",
  simT1: "قد يعجبك", simT2: "أيضًا", allAreaProjects: "كل مشروعات {a}", downShort: "مقدم",
  partnerLine: "شريك معنا؟ سجّل الدخول لمعرفة المتاح والمستندات.", amenitiesT1: "الحياة في", pageSections: "في هذه الصفحة",
};

export const dict = (l: Locale): Dict => (l === "ar" ? ar : en);
