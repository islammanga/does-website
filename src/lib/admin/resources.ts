import { LEAD_STATUSES } from "./leads";
/**
 * ADMIN PORTAL — what can be edited, and how.
 * To add a field to a form: add the column in Supabase (SQL), then add one line here.
 */

export type FieldType =
  | "text" | "textarea" | "number" | "boolean" | "select" | "ref"
  | "image" | "images" | "file" | "private-files" | "readonly";

export type Field = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  help?: string;
  options?: { value: string; label: string }[];
  ref?: { table: string; label: string };
  dir?: "rtl" | "ltr";
  half?: boolean; // sits side by side with the next half field
  group?: string; // heading above this field
  cover?: string; // for "images": the cover-photo field that "Set as cover" fills
};

export type Resource = {
  key: string;
  table: string;
  title: string;
  singular: string;
  idField?: string;
  singleton?: boolean;
  canCreate?: boolean;
  canDelete?: boolean;
  slugFrom?: string;
  order: { column: string; ascending?: boolean };
  list: { name: string; label: string; type?: "boolean" | "ref" | "date" | "badge" }[];
  filterBy?: { field: string; label: string; refTable: string };
  search?: string[]; // columns the list search box looks in
  filters?: { name: string; label: string; options?: { value: string; label: string }[] }[]; // no options = Yes/No
  sortable?: boolean; // drag-to-reorder writes sort_order
  fields: Field[];
};

const STATUS = [
  { value: "new_launch", label: "New launch" },
  { value: "under_construction", label: "Under construction" },
  { value: "ready", label: "Ready to move" },
];
const LEAD_STATUS = LEAD_STATUSES.map(([value, label]) => ({ value, label }));
const en = (name: string, label: string, type: FieldType = "text", extra: Partial<Field> = {}): Field[] => [
  { name: `${name}_en`, label: `${label} (English)`, type, half: type === "text", ...extra },
  { name: `${name}_ar`, label: `${label} (Arabic)`, type, half: type === "text", dir: "rtl", ...extra, required: false, group: undefined },
];

export const RESOURCES: Record<string, Resource> = {
  projects: {
    key: "projects", table: "projects", title: "Projects", singular: "project", slugFrom: "name_en",
    canCreate: true, canDelete: true,
    order: { column: "sort_order" }, search: ["name_en", "name_ar", "slug"], sortable: true,
    filters: [{ name: "is_published", label: "Published" }, { name: "is_featured", label: "Featured" }],
    list: [
      { name: "name_en", label: "Name" }, { name: "area_id", label: "Area", type: "ref" },
      { name: "status", label: "Status", type: "badge" }, { name: "is_featured", label: "Featured", type: "boolean" },
      { name: "is_published", label: "Published", type: "boolean" },
    ],
    fields: [
      ...en("name", "Project name", "text", { required: true, group: "Basics" }),
      { name: "slug", label: "Web address (slug)", type: "text", help: "Leave empty to create it from the English name.", half: true, dir: "ltr" },
      { name: "status", label: "Status", type: "select", options: STATUS, half: true },
      { name: "developer_id", label: "Developer", type: "ref", ref: { table: "developers", label: "name_en" }, half: true },
      { name: "area_id", label: "Area", type: "ref", ref: { table: "areas", label: "name_en" }, half: true },
      { name: "district", label: "District (e.g. R7, Golden Square)", type: "text", half: true },
      ...en("unit_types", "Unit types (short line)"),
      ...en("description", "Description", "textarea"),
      { name: "price_from", label: "Starting price (EGP)", type: "number", half: true, group: "Numbers" },
      { name: "down_payment_pct", label: "Down payment from (%)", type: "number", half: true },
      { name: "installment_years", label: "Installments up to (years)", type: "number", half: true },
      { name: "delivery_year", label: "Delivery year", type: "number", half: true },
      { name: "land_area_acres", label: "Land area (acres)", type: "number", half: true },
      { name: "sort_order", label: "Order in lists (low first)", type: "number", half: true },
      { name: "cover_image_url", label: "Cover photo", type: "image", group: "Photos & files" },
      { name: "gallery", label: "Gallery photos", type: "images", cover: "cover_image_url" },
      { name: "brochure_url", label: "Brochure (PDF)", type: "file", half: true },
      { name: "master_plan_url", label: "Master plan (image or PDF)", type: "file", half: true },
      ...en("amenities", "Amenities — one per line", "textarea", { group: "Amenities & location" }),
      ...en("nearby", "Nearby — one per line, like: Mall | 10 min", "textarea"),
      { name: "latitude", label: "Map latitude", type: "number", half: true, help: "In Google Maps, right-click the spot and click the numbers to copy them." },
      { name: "longitude", label: "Map longitude", type: "number", half: true },
      { name: "is_featured", label: "Show on the home page", type: "boolean", group: "Visibility" },
      { name: "is_published", label: "Published (visible on the website)", type: "boolean" },
      { name: "market_sync", label: "Update from the market Excel files", type: "boolean", group: "Market data",
        help: "On: every import refreshes the starting price, down payment, years, delivery, unit types and the 1–2 sample units. Photos, descriptions and Arabic text are never changed." },
      { name: "units_total", label: "Units in the full price list (set by the import)", type: "readonly", half: true },
      { name: "cash_discount_max", label: "Cash discount up to % (set by the import)", type: "readonly", half: true },
    ],
  },
  project_private: {
    key: "project_private", table: "project_private", title: "Partner-only details", singular: "partner details",
    idField: "project_id", order: { column: "project_id" }, list: [],
    fields: [
      { name: "units_available", label: "Units available", type: "number", half: true },
      { name: "price_per_m2", label: "Price per m² (EGP)", type: "number", half: true },
      { name: "commission_pct", label: "Commission (%)", type: "number", half: true },
      { name: "payment_details", label: "Payment details", type: "textarea" },
      { name: "internal_notes", label: "Internal notes", type: "textarea" },
      { name: "documents", label: "Documents (price lists, contracts…)", type: "private-files", help: "Only signed-in partners can open these." },
    ],
  },
  project_units: {
    key: "project_units", table: "project_units", title: "Unit types & prices", singular: "unit type",
    canCreate: true, canDelete: true, order: { column: "sort_order" },
    filterBy: { field: "project_id", label: "Project", refTable: "projects" },
    list: [{ name: "project_id", label: "Project", type: "ref" }, { name: "type_en", label: "Unit type" }, { name: "price_from", label: "Starting price" }],
    fields: [
      { name: "project_id", label: "Project", type: "ref", ref: { table: "projects", label: "name_en" }, required: true },
      ...en("type", "Unit type", "text", { required: true }),
      { name: "bedrooms", label: "Bedrooms (e.g. 1 – 3)", type: "text", half: true },
      { name: "price_from", label: "Starting price (EGP)", type: "number", half: true },
      { name: "size_from", label: "Size from (m²)", type: "number", half: true },
      { name: "size_to", label: "Size to (m²)", type: "number", half: true },
      { name: "sort_order", label: "Order", type: "number", half: true },
    ],
  },
  project_payment_plans: {
    key: "project_payment_plans", table: "project_payment_plans", title: "Payment plans", singular: "payment plan",
    canCreate: true, canDelete: true, order: { column: "sort_order" },
    filterBy: { field: "project_id", label: "Project", refTable: "projects" },
    list: [{ name: "project_id", label: "Project", type: "ref" }, { name: "name_en", label: "Plan" }, { name: "down_payment_pct", label: "Down %" }, { name: "years", label: "Years" }],
    fields: [
      { name: "project_id", label: "Project", type: "ref", ref: { table: "projects", label: "name_en" }, required: true },
      ...en("name", "Plan name", "text", { required: true }),
      { name: "down_payment_pct", label: "Down payment (%)", type: "number", half: true },
      { name: "years", label: "Years", type: "number", half: true },
      ...en("note", "Note (shown when years is empty)"),
      { name: "is_highlighted", label: "Highlight in gold (most chosen)", type: "boolean" },
      { name: "sort_order", label: "Order", type: "number", half: true },
    ],
  },
  developers: {
    key: "developers", table: "developers", title: "Developers", singular: "developer", slugFrom: "name_en",
    canCreate: true, canDelete: true, order: { column: "sort_order" }, search: ["name_en", "name_ar", "slug"], sortable: true,
    filters: [{ name: "is_published", label: "Published" }, { name: "is_featured", label: "Featured" }],
    list: [{ name: "name_en", label: "Name" }, { name: "is_featured", label: "Featured", type: "boolean" }, { name: "is_published", label: "Published", type: "boolean" }],
    fields: [
      ...en("name", "Name", "text", { required: true }),
      { name: "slug", label: "Web address (slug)", type: "text", help: "Leave empty to create it from the English name.", dir: "ltr" },
      ...en("description", "Short description", "textarea"),
      { name: "logo_url", label: "Logo", type: "image" },
      { name: "logo_on_dark", label: "Show the logo on a dark tile (use for white logos)", type: "boolean" },
      { name: "founded_year", label: "Founded (year, e.g. 1998)", type: "number", half: true, help: "Shown on the developer page. Leave empty to hide." },
      ...en("chairman", "Chairman", "text", { help: "Shown on the developer page. Leave empty to hide." }),
      { name: "is_reviewed", label: "Reviewed by Dose (shows the “Dose reviewed” badge)", type: "boolean" },
      { name: "market_names", label: "Other spellings in the Excel files", type: "textarea", dir: "ltr",
        help: "One per line, e.g. Akam for Akam Developments. Imports treat these names as this developer, so no duplicate is made." },
      { name: "sort_order", label: "Order", type: "number", half: true },
      { name: "is_featured", label: "Show on the home page", type: "boolean" },
      { name: "is_published", label: "Published", type: "boolean" },
    ],
  },
  areas: {
    key: "areas", table: "areas", title: "Areas", singular: "area", slugFrom: "name_en",
    canCreate: true, canDelete: true, order: { column: "sort_order" }, search: ["name_en", "name_ar", "slug"], sortable: true,
    filters: [{ name: "is_published", label: "Published" }, { name: "is_featured", label: "Featured" }],
    list: [{ name: "name_en", label: "Name" }, { name: "is_featured", label: "Featured", type: "boolean" }, { name: "is_published", label: "Published", type: "boolean" }],
    fields: [
      ...en("name", "Name", "text", { required: true }),
      { name: "slug", label: "Web address (slug)", type: "text", dir: "ltr", help: "Leave empty to create it from the English name." },
      { name: "image_url", label: "Photo", type: "image" },
      { name: "market_names", label: "Names used in the Excel files", type: "textarea", dir: "ltr",
        help: "One per line. Projects whose region or destination has one of these names go in this area, e.g. October Gardens for 6th of October." },
      { name: "sort_order", label: "Order", type: "number", half: true },
      { name: "is_featured", label: "Show in the home page area strip", type: "boolean" },
      { name: "is_published", label: "Published", type: "boolean" },
    ],
  },
  news_items: {
    key: "news_items", table: "news_items", title: "News ticker", singular: "news line",
    canCreate: true, canDelete: true, order: { column: "sort_order" },
    search: ["text_en", "text_ar"], sortable: true, filters: [{ name: "is_active", label: "Showing" }],
    list: [{ name: "text_en", label: "Text" }, { name: "is_active", label: "Showing", type: "boolean" }],
    fields: [
      { name: "text_en", label: "Text (English)", type: "text", required: true },
      { name: "text_ar", label: "Text (Arabic)", type: "text", dir: "rtl" },
      { name: "link_url", label: "Link (optional)", type: "text", dir: "ltr", help: "Where a click goes, e.g. /en/projects/sample-project-1" },
      { name: "sort_order", label: "Order", type: "number", half: true },
      { name: "is_active", label: "Show in the ticker", type: "boolean" },
    ],
  },
  leads: {
    key: "leads", table: "leads", title: "Leads", singular: "lead", canDelete: true,
    order: { column: "created_at", ascending: false },
    search: ["name", "phone", "email"], filters: [{ name: "status", label: "Status", options: LEAD_STATUS }],
    list: [{ name: "created_at", label: "Received", type: "date" }, { name: "name", label: "Name" }, { name: "phone", label: "Phone" }, { name: "project_id", label: "Project", type: "ref" }, { name: "status", label: "Status", type: "badge" }],
    fields: [
      { name: "status", label: "Status", type: "select", options: LEAD_STATUS },
      { name: "name", label: "Name", type: "readonly", half: true },
      { name: "phone", label: "Phone", type: "readonly", half: true },
      { name: "email", label: "Email", type: "readonly", half: true },
      { name: "best_time", label: "Best time to call", type: "readonly", half: true },
      { name: "unit_type", label: "Unit type", type: "readonly", half: true },
      { name: "source_page", label: "Sent from page", type: "readonly", half: true },
      { name: "method", label: "Asked for (booking)", type: "readonly", half: true },
      { name: "budget", label: "Budget (booking)", type: "readonly", half: true },
      { name: "timeline", label: "Timeline (booking)", type: "readonly", half: true },
      { name: "pay_by", label: "Paying by (booking)", type: "readonly", half: true },
      { name: "message", label: "Message", type: "readonly" },
      { name: "notes", label: "Notes (only the team sees these)", type: "textarea" },
    ],
  },
  settings: {
    key: "settings", table: "site_settings", title: "Site settings", singular: "settings", singleton: true,
    order: { column: "id" }, list: [],
    fields: [
      { name: "whatsapp_number", label: "WhatsApp number (with country code, e.g. 201001234567)", type: "text", dir: "ltr", group: "WhatsApp & call buttons", half: true },
      { name: "phone_number", label: "Phone number for the call button", type: "text", dir: "ltr", half: true },
      ...en("whatsapp_message", "WhatsApp first message"),
      { name: "show_whatsapp", label: "Show the WhatsApp button", type: "boolean" },
      { name: "show_call", label: "Show the call button", type: "boolean" },
      { name: "email", label: "Email", type: "text", dir: "ltr", group: "Contact details" },
      ...en("address", "Address"),
      { name: "instagram_url", label: "Instagram link", type: "text", dir: "ltr", half: true, group: "Social links" },
      { name: "facebook_url", label: "Facebook link", type: "text", dir: "ltr", half: true },
      { name: "linkedin_url", label: "LinkedIn link", type: "text", dir: "ltr", half: true },
      { name: "youtube_url", label: "YouTube link", type: "text", dir: "ltr", half: true },
      { name: "tiktok_url", label: "TikTok link", type: "text", dir: "ltr", half: true },
      { name: "commercial_reg_no", label: "Commercial registration number", type: "text", dir: "ltr", half: true, group: "Company registration", help: "Shown in the footer and on the Privacy page. Leave empty to hide." },
      { name: "brokerage_licence_no", label: "Brokerage licence number", type: "text", dir: "ltr", half: true, help: "Shown in the footer. Leave empty to hide." },
      ...en("hero_kicker", "Home: small line above the headline", "text", { group: "Home page" }),
      ...en("hero_title", "Home: headline"),
      ...en("hero_subtitle", "Home: text under the headline", "textarea"),
      { name: "hero_image_url", label: "Home: big background photo", type: "image" },
      ...en("about_title", "About: title", "text", { group: "About section" }),
      ...en("about_body", "About: text", "textarea"),
      { name: "about_image_url", label: "About: photo", type: "image" },
      { name: "stat1_value", label: "Number 1 (e.g. 12)", type: "text", group: "Numbers (Home and About pages)" },
      ...en("stat1_label", "Number 1 label"),
      { name: "stat2_value", label: "Number 2", type: "text" },
      ...en("stat2_label", "Number 2 label"),
      { name: "stat3_value", label: "Number 3", type: "text" },
      ...en("stat3_label", "Number 3 label"),
      { name: "stat4_value", label: "Number 4 (leave empty to show three)", type: "text" },
      ...en("stat4_label", "Number 4 label"),
      ...en("about_intro", "About page: intro under the title", "textarea", { group: "About page" }),
      ...en("values_title", "About page: heading of the three values"),
      ...en("value1_title", "Value 1: title"),
      ...en("value1_body", "Value 1: text", "textarea"),
      ...en("value2_title", "Value 2: title"),
      ...en("value2_body", "Value 2: text", "textarea"),
      ...en("value3_title", "Value 3: title"),
      ...en("value3_body", "Value 3: text", "textarea"),
      ...en("team_title", "About page: team heading", "text", { help: "The people themselves are in Team members." }),
      ...en("privacy", "Privacy page text — start each section with a line like: ## What we collect. Leave empty to show the standard text.", "textarea", { group: "Privacy page" }),
      ...en("contact_intro", "Contact page: intro", "textarea", { group: "Contact page" }),
      ...en("hours", "Opening hours — one per line, like: Sunday – Thursday | 10:00 – 19:00", "textarea"),
      { name: "office_lat", label: "Office map latitude", type: "number", half: true, help: "In Google Maps, right-click the office and click the numbers to copy them. Leave empty to hide the map." },
      { name: "office_lng", label: "Office map longitude", type: "number", half: true },
    ],
  },
  team_members: {
    key: "team_members", table: "team_members", title: "Team members", singular: "team member",
    canCreate: true, canDelete: true, order: { column: "sort_order" },
    search: ["name_en", "name_ar", "role_en"], sortable: true, filters: [{ name: "is_published", label: "Showing" }],
    list: [{ name: "name_en", label: "Name" }, { name: "role_en", label: "Role" }, { name: "is_published", label: "Showing", type: "boolean" }],
    fields: [
      ...en("name", "Name", "text", { required: true }),
      ...en("role", "Role / job title"),
      { name: "photo_url", label: "Photo (portrait)", type: "image" },
      { name: "sort_order", label: "Order (low first)", type: "number", half: true },
      { name: "is_published", label: "Show on the About page", type: "boolean" },
    ],
  },
};

/** Partner links: everyone signed in (partners and admins). Icons are names in PortalIcons. */
export const PARTNER_NAV = [
  { href: "/dashboard", label: "Find a project", icon: "search", short: "Find" },
  { href: "/dashboard?fav=1", label: "Saved", icon: "star", short: "Saved" },
  { href: "/dashboard/offers", label: "Offers sent", icon: "send", short: "Offers" },
  { href: "/dashboard/account", label: "My account", icon: "user", short: "Account" },
] as const;

/** Admin links: rendered only for admins (and the routes check requireAdmin). */
export const NAV = [
  { href: "/admin", label: "Overview", icon: "chart" },
  { href: "/admin/projects", label: "Projects", icon: "building" },
  { href: "/admin/market-import", label: "Price import", icon: "upload" },
  { href: "/admin/developers", label: "Developers", icon: "grid" },
  { href: "/admin/master-plans", label: "Master plans", icon: "layers" },
  { href: "/admin/leads", label: "Leads", icon: "mail" },
  { href: "/admin/users", label: "Team accounts", icon: "users" },
  { href: "/admin/settings", label: "Site settings", icon: "sliders" },
  { href: "/admin/areas", label: "Areas", icon: "pin" },
  { href: "/admin/team_members", label: "Team on About page", icon: "user" },
  { href: "/admin/news_items", label: "News ticker", icon: "news" },
  { href: "/admin/media", label: "Media library", icon: "image" },
  { href: "/admin/activity", label: "Activity log", icon: "clock" },
] as const;

export function slugify(s: string) {
  return s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 80);
}
