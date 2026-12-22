import { publicClient } from "@/lib/supabase/public";
import { isConfigured } from "@/lib/env";
import { cached, guard } from "@/lib/cache";
import { parseCorners, type MapPlan } from "@/lib/geo/plan";

export type Row = Record<string, any>;

/** Supabase reports errors in the result instead of throwing. Throwing here keeps a failed read
 *  out of the cache and gets it logged (see `cached` in lib/cache.ts). */
function must<T extends { error: { message: string } | null }>(res: T): T {
  if (res.error) throw new Error(res.error.message);
  return res;
}

async function readSettings(): Promise<Row> {
  if (!isConfigured()) return {};
  const { data } = must(await publicClient().from("site_settings").select("*").eq("id", 1).maybeSingle());
  return data ?? {};
}

async function readNews(): Promise<Row[]> {
  if (!isConfigured()) return [];
  const { data } = must(await publicClient().from("news_items").select("*").eq("is_active", true).order("sort_order"));
  return data ?? [];
}

async function readAreas(featuredOnly = false): Promise<Row[]> {
  if (!isConfigured()) return [];
  let q = publicClient().from("areas").select("*").eq("is_published", true).order("sort_order");
  if (featuredOnly) q = q.eq("is_featured", true);
  const { data } = must(await q);
  return data ?? [];
}

async function readDevelopers(featuredOnly = false): Promise<Row[]> {
  if (!isConfigured()) return [];
  let q = publicClient()
    .from("developers")
    .select("*, projects(count)")
    .eq("is_published", true)
    .order("sort_order");
  if (featuredOnly) q = q.eq("is_featured", true);
  const { data } = must(await q);
  return (data ?? []).map((d: Row) => ({ ...d, project_count: d.projects?.[0]?.count ?? 0 }));
}

/** Developers list page: search by name (either language) and paginate. */
/** Home page: featured developers with the names and areas of their published projects. */
async function readSpotlight(): Promise<Row[]> {
  if (!isConfigured()) return [];
  const { data } = must(await publicClient()
    .from("developers")
    .select("id,slug,name_en,name_ar,logo_url,logo_on_dark,projects(name_en,name_ar,is_published,sort_order,area:areas(name_en,name_ar))")
    .eq("is_published", true).eq("is_featured", true)
    .order("sort_order").limit(6));
  return (data ?? []).map((d: Row) => ({
    ...d,
    projects: (d.projects ?? []).filter((x: Row) => x.is_published).sort((a: Row, b: Row) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
  }));
}

/** Developers page: every published developer with the names and area slugs of its published projects
 *  (the page filters by destination, first letter and search itself; ~150 rows). */
async function readDevDirectory(): Promise<Row[]> {
  if (!isConfigured()) return [];
  const { data } = must(await publicClient()
    .from("developers")
    .select("id,slug,name_en,name_ar,logo_url,logo_on_dark,is_featured,sort_order,projects(name_en,name_ar,is_published,area:areas(slug))")
    .eq("is_published", true)
    .order("sort_order").order("name_en"));
  return (data ?? []).map((d: Row) => {
    const pr = (d.projects ?? []).filter((x: Row) => x.is_published);
    return { ...d, projects: pr, project_count: pr.length, area_slugs: [...new Set(pr.map((x: Row) => x.area?.slug).filter(Boolean))] };
  });
}

/** About page map: name, slug and area of every published project (featured first). */
async function readProjectIndex(): Promise<Row[]> {
  if (!isConfigured()) return [];
  const { data } = must(await publicClient()
    .from("projects")
    .select("slug,name_en,name_ar,is_featured,sort_order,area:areas(slug)")
    .eq("is_published", true)
    .order("is_featured", { ascending: false }).order("sort_order").limit(5000));
  return data ?? [];
}

/** Published projects per area slug (the counts on the Projects page tabs). */
async function readAreaCounts(): Promise<Record<string, number>> {
  if (!isConfigured()) return {};
  const { data } = must(await publicClient().from("projects").select("area:areas(slug)").eq("is_published", true).limit(5000));
  const out: Record<string, number> = {};
  for (const r of (data ?? []) as Row[]) { const s = r.area?.slug; if (s) out[s] = (out[s] ?? 0) + 1; }
  return out;
}

/** How many published projects and developers there are (the numbers on the Home page). */
async function readCounts(): Promise<{ projects: number; developers: number }> {
  if (!isConfigured()) return { projects: 0, developers: 0 };
  const [p, d] = await Promise.all([
    publicClient().from("projects").select("id", { count: "exact", head: true }).eq("is_published", true),
    publicClient().from("developers").select("id", { count: "exact", head: true }).eq("is_published", true),
  ]);
  return { projects: must(p).count ?? 0, developers: must(d).count ?? 0 };
}

async function readDevelopersPage(f: { q?: string; page?: number; perPage?: number } = {}): Promise<{ rows: Row[]; total: number }> {
  if (!isConfigured()) return { rows: [], total: 0 };
  const perPage = f.perPage ?? 12;
  const page = Math.max(1, f.page ?? 1);
  let q = publicClient()
    .from("developers")
    .select("*, projects(count)", { count: "exact" })
    .eq("is_published", true)
    .order("sort_order")
    .order("name_en");
  const term = (f.q ?? "").replace(/[%,()]/g, " ").trim();
  if (term) q = q.or(`name_en.ilike.%${term}%,name_ar.ilike.%${term}%`);
  const { data, count } = must(await q.range((page - 1) * perPage, page * perPage - 1));
  return {
    rows: (data ?? []).map((d: Row) => ({ ...d, project_count: d.projects?.[0]?.count ?? 0 })),
    total: count ?? 0,
  };
}

async function readDeveloper(slug: string): Promise<Row | null> {
  if (!isConfigured()) return null;
  const { data } = must(await publicClient().from("developers").select("*").eq("slug", slug).eq("is_published", true).maybeSingle());
  return data ?? null;
}

async function readTeam(): Promise<Row[]> {
  if (!isConfigured()) return [];
  const { data } = must(await publicClient().from("team_members").select("*").eq("is_published", true).order("sort_order"));
  return data ?? [];
}

export type ProjectFilters = {
  /** `area`: one area slug, or several joined by commas (a destination such as West Cairo).
   *  `type`: residential (no filter), commercial, administrative or medical, matched on the unit types. */
  q?: string; area?: string; developer?: string; status?: string; budget?: string; type?: string; sort?: string;
  page?: number; perPage?: number; featured?: boolean; excludeId?: string;
};

const PROJECT_LIST = "*, developer:developers(slug,name_en,name_ar), area:areas(slug,name_en,name_ar)";

const NONE = "00000000-0000-0000-0000-000000000000";

/** Turns the area/developer slugs into ids (needed before building the query). */
async function filterIds(f: ProjectFilters) {
  const slugs = (f.area ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 12);
  const [a, d] = await Promise.all([
    slugs.length ? publicClient().from("areas").select("id").in("slug", slugs) : null,
    f.developer ? publicClient().from("developers").select("id").eq("slug", f.developer).maybeSingle() : null,
  ]);
  if (a) must(a);
  if (d) must(d);
  const areaIds = (a?.data ?? []).map((r: Row) => r.id as string);
  return { areaIds: areaIds.length ? areaIds : [NONE], devId: d?.data?.id ?? NONE };
}

/** Words in a project's unit types that mean each kind of property (English and Arabic). */
const TYPE_WORDS: Record<string, string[]> = {
  apartments: ["apartment", "duplex", "penthouse", "studio", "شقق", "شقة", "دوبلكس", "بنتهاوس"],
  villas: ["villa", "townhouse", "town house", "twin", "فيلا", "فيلات", "تاون", "توين"],
  chalets: ["chalet", "شاليه", "شاليهات"],
  commercial: ["commercial", "retail", "shop", "تجاري", "محل"],
  administrative: ["administrative", "office", "إداري", "مكتب", "مكاتب"],
  medical: ["medical", "clinic", "طبي", "عياد"],
};

/** Applies the public filters to a projects query. Synchronous on purpose: a Supabase
 *  query returned from an async function would be run (awaited) too early. */
function filterProjects<Q extends Record<string, any>>(q: Q, f: ProjectFilters, ids: { areaIds: string[]; devId: string }): Q {
  let r: any = q;
  if (f.featured) r = r.eq("is_featured", true);
  if (f.status === "offplan") r = r.neq("status", "ready"); // new launch + under construction
  else if (f.status && f.status !== "all") r = r.eq("status", f.status);
  if (f.excludeId) r = r.neq("id", f.excludeId);
  if (f.area) r = r.in("area_id", ids.areaIds);
  const words = f.type ? TYPE_WORDS[f.type] : undefined;
  if (words) r = r.or(words.flatMap((w) => [`unit_types_en.ilike.%${w}%`, `unit_types_ar.ilike.%${w}%`]).join(","));
  if (f.developer) r = r.eq("developer_id", ids.devId);
  if (f.q) {
    const term = f.q.replace(/[%,()]/g, " ").trim();
    if (term) r = r.or(`name_en.ilike.%${term}%,name_ar.ilike.%${term}%,district.ilike.%${term}%`);
  }
  if (f.budget) {
    const [min, max] = f.budget.split("-").map(Number);
    if (!Number.isNaN(min)) r = r.gte("price_from", min);
    if (max) r = r.lte("price_from", max);
  }
  return r;
}

async function readProjects(f: ProjectFilters = {}): Promise<{ rows: Row[]; total: number }> {
  if (!isConfigured()) return { rows: [], total: 0 };
  const perPage = f.perPage ?? 9;
  const page = Math.max(1, f.page ?? 1);
  let q = filterProjects(publicClient().from("projects").select(PROJECT_LIST, { count: "exact" }).eq("is_published", true), f, await filterIds(f));
  if (f.sort === "price_asc") q = q.order("price_from", { ascending: true, nullsFirst: false });
  else if (f.sort === "price_desc") q = q.order("price_from", { ascending: false, nullsFirst: false });
  else q = q.order("sort_order").order("created_at", { ascending: false });

  const { data, count } = must(await q.range((page - 1) * perPage, page * perPage - 1));
  return { rows: data ?? [], total: count ?? 0 };
}

/** Map view: every matching project that has a location (small columns only). */
async function readProjectPins(f: ProjectFilters = {}): Promise<{ pins: Row[]; total: number }> {
  if (!isConfigured()) return { pins: [], total: 0 };
  const cols = "id,slug,name_en,name_ar,status,price_from,latitude,longitude,cover_image_url,area:areas(name_en,name_ar)";
  const q = filterProjects(publicClient().from("projects").select(cols, { count: "exact" }).eq("is_published", true), f, await filterIds(f));
  const { data, count } = must(await q.order("sort_order").limit(500));
  const pins = (data ?? []).filter((r: Row) => r.latitude != null && r.longitude != null);
  return { pins, total: count ?? 0 };
}

/** Published master plans the visitor may see (the database decides: published plans of
 *  published projects). Only the few columns the map needs. */
async function readMasterPlans(projectIds?: string[]): Promise<MapPlan[]> {
  if (!isConfigured()) return [];
  let q = publicClient().from("master_plans").select("id,name,image_path,corners,opacity,project_id").eq("is_published", true);
  if (projectIds) { if (!projectIds.length) return []; q = q.in("project_id", projectIds); }
  const { data } = must(await q.order("sort_order").limit(500));
  return (data ?? []).flatMap((r: Row) => {
    const c = parseCorners(r.corners);
    return c ? [{ id: r.id, name: r.name, url: mediaUrl(r.image_path)!, corners: c, opacity: Number(r.opacity), pinId: r.project_id }] : [];
  });
}

const PROJECT_FULL = "*, developer:developers(*), area:areas(slug,name_en,name_ar), units:project_units(*), plans:project_payment_plans(*)";

/** A published project, or with `preview` an unpublished one too (only works for a signed-in admin,
 *  because the query then runs as that user and the database's rules decide). */
export async function getProject(slug: string, opts: { preview?: boolean } = {}): Promise<Row | null> {
  if (!isConfigured()) return null;
  let data: Row | null = null;
  if (opts.preview) {
    const { getCurrentProfile } = await import("@/lib/auth");
    const me = await getCurrentProfile();
    if (me?.role === "admin" && me.is_active) {
      const { serverClient } = await import("@/lib/supabase/server");
      ({ data } = await (await serverClient()).from("projects").select(PROJECT_FULL).eq("slug", slug).maybeSingle());
    }
  }
  if (!data) data = await getPublishedProject(slug);
  if (!data) return null;
  data = { ...data };
  data.units = [...(data.units ?? [])].sort((a: Row, b: Row) => a.sort_order - b.sort_order);
  data.plans = [...(data.plans ?? [])].sort((a: Row, b: Row) => a.sort_order - b.sort_order);
  return data;
}

const getPublishedProject = cached("project", async (slug: string): Promise<Row | null> => {
  const { data } = must(await publicClient().from("projects").select(PROJECT_FULL).eq("slug", slug).eq("is_published", true).maybeSingle());
  return data ?? null;
});

/** Free-text searches are not cached: each one would be a new cache entry (KV writes are
 *  limited), and they are rare. Everything else is (see lib/cache.ts). */
const hasSearch = (f: { q?: string }) => Boolean(f.q?.trim());

/** Every published project and developer, for the sitemap. */
async function readSitemap(): Promise<{ projects: Row[]; developers: Row[] }> {
  if (!isConfigured()) return { projects: [], developers: [] };
  const [pr, dv] = await Promise.all([
    publicClient().from("projects").select("slug,updated_at").eq("is_published", true).order("slug").limit(5000),
    publicClient().from("developers").select("slug,updated_at").eq("is_published", true).order("slug").limit(2000),
  ]);
  return { projects: must(pr).data ?? [], developers: must(dv).data ?? [] };
}
export const getSitemap = cached("sitemap", readSitemap, { projects: [] as Row[], developers: [] as Row[] });

const NO_ROWS = { rows: [] as Row[], total: 0 };
export const getSettings = cached("settings", readSettings, {} as Row);
export const getNews = cached("news", readNews, [] as Row[]);
export const getAreas = cached("areas", readAreas, [] as Row[]);
export const getDevelopers = cached("developers", readDevelopers, [] as Row[]);
export const getDeveloper = cached("developer", readDeveloper); // no fallback: an error page, not "not found"
export const getTeam = cached("team", readTeam, [] as Row[]);
export const getSpotlight = cached("spotlight", readSpotlight, [] as Row[]);
export const getCounts = cached("counts", readCounts, { projects: 0, developers: 0 });
export const getDevDirectory = cached("dev-directory", readDevDirectory, [] as Row[]);
export const getProjectIndex = cached("project-index", readProjectIndex, [] as Row[]);
export const getAreaCounts = cached("area-counts", readAreaCounts, {} as Record<string, number>);
export const getMasterPlans = cached("master-plans", readMasterPlans, [] as MapPlan[]);
const cDevelopersPage = cached("developers-page", readDevelopersPage, NO_ROWS);
const cProjects = cached("projects", readProjects, NO_ROWS);
const cProjectPins = cached("project-pins", readProjectPins, { pins: [] as Row[], total: 0 });
const sDevelopersPage = guard("developers-search", readDevelopersPage, NO_ROWS);
const sProjects = guard("projects-search", readProjects, NO_ROWS);
const sProjectPins = guard("project-pins-search", readProjectPins, { pins: [] as Row[], total: 0 });
export const getDevelopersPage = (f: Parameters<typeof readDevelopersPage>[0] = {}) => (hasSearch(f) ? sDevelopersPage(f) : cDevelopersPage(f));
export const getProjects = (f: ProjectFilters = {}) => (hasSearch(f) ? sProjects(f) : cProjects(f));
export const getProjectPins = (f: ProjectFilters = {}) => (hasSearch(f) ? sProjectPins(f) : cProjectPins(f));

export function mediaUrl(path: string | null | undefined) {
  if (!path) return "";
  if (/^https?:\/\//.test(path)) return path;
  if (path.startsWith("/")) return path; // files shipped with the site, e.g. /developers/sodic-on-dark.webp
  return `${process.env.SUPABASE_URL}/storage/v1/object/public/media/${path}`;
}
