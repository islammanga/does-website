import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { mediaUrl } from "@/lib/data";
import { fmtInt } from "@/lib/market/format";
import { Flash } from "@/components/admin/Shell";
import { Ic } from "@/components/admin/PortalIcons";
import { ProjectsTable, type ProjectRow } from "@/components/admin/ProjectsTable";

export const metadata = { title: "Projects · Dose Investment" };

const PER_PAGE = 20;
const STATUS: Record<string, string> = { ready: "Ready", under_construction: "Off-plan", new_launch: "Launch" };
const clean = (s: string) => s.replace(/[%,()*\\]/g, " ").trim().slice(0, 80);
const ago = (iso: string) => {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  if (d <= 0) return "Today";
  if (d === 1) return "Yesterday";
  if (d < 30) return `${d} days ago`;
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
};

// Projects list (design: AdminProjects).
export default async function Projects({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const supa = await serverClient();
  const show = ["published", "drafts", "attention"].includes(sp.show ?? "") ? sp.show! : sp.need ? "attention" : "all";
  const need = sp.need === "photos" || sp.need === "price" ? sp.need : null;
  const term = clean(sp.q ?? "");
  const page = Math.max(1, Math.min(500, parseInt(sp.page ?? "1", 10) || 1));

  let devIds: string[] = [];
  if (term) {
    const { data } = await supa.from("developers").select("id").ilike("name_en", `%${term}%`).limit(50);
    devIds = (data ?? []).map((d) => d.id);
  }
  let q = supa.from("projects")
    .select("id, name_en, status, price_from, cover_image_url, is_featured, is_published, updated_at, district, developer:developers(name_en), area:areas(name_en)", { count: "exact" })
    .order("sort_order").order("name_en").order("id");
  if (show === "published") q = q.eq("is_published", true);
  if (show === "drafts") q = q.eq("is_published", false);
  if (show === "attention") {
    q = q.eq("is_published", true);
    if (need === "photos") q = q.or("cover_image_url.is.null,cover_image_url.eq.");
    else if (need === "price") q = q.or("price_from.is.null,price_from.eq.0");
    else q = q.or("cover_image_url.is.null,cover_image_url.eq.,price_from.is.null,price_from.eq.0");
  }
  if (term) q = q.or([`name_en.ilike.%${term}%`, `name_ar.ilike.%${term}%`, ...(devIds.length ? [`developer_id.in.(${devIds.join(",")})`] : [])].join(","));
  const from = (page - 1) * PER_PAGE;
  const [{ data, count, error }, { count: total }] = await Promise.all([
    q.range(from, from + PER_PAGE - 1),
    supa.from("projects").select("id", { count: "exact", head: true }),
  ]);
  const list = (data ?? []) as any[];

  // Units: the price-sheet units linked to each project.
  const units = new Map<string, number>();
  if (list.length) {
    const { data: mk } = await supa.from("market_projects").select("project_id, market_units(count)").in("project_id", list.map((p) => p.id));
    for (const m of (mk ?? []) as any[]) units.set(m.project_id, (units.get(m.project_id) ?? 0) + (m.market_units?.[0]?.count ?? 0));
  }

  const rows: ProjectRow[] = list.map((p) => ({
    id: p.id, name: p.name_en, developer: p.developer?.name_en ?? "",
    area: [p.district, p.area?.name_en].filter(Boolean).join(" · ") || "—",
    status: p.status, statusLabel: STATUS[p.status] ?? p.status,
    from: p.price_from ? `EGP ${fmtInt(p.price_from)}` : "—",
    units: units.has(p.id) ? units.get(p.id)! : null,
    updated: ago(p.updated_at),
    thumb: p.cover_image_url ? mediaUrl(p.cover_image_url) : null,
    flags: [!p.price_from ? "No price" : "", !p.cover_image_url ? "No photos" : ""].filter(Boolean),
    is_featured: !!p.is_featured, is_published: !!p.is_published,
  }));
  const pages = Math.max(1, Math.ceil((count ?? 0) / PER_PAGE));
  const filtered = show !== "all" || !!term;
  const href = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ show: sp.show, need: sp.need, q: sp.q, page: undefined, ...o })) if (v) p.set(k, v);
    const s = p.toString();
    return `/admin/projects${s ? `?${s}` : ""}`;
  };
  const pageList = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);

  return (
    <>
      <header className="fd-head">
        <div><p className="kick">Admin</p><h1>Projects <span className="ld-week">· {fmtInt(total ?? 0)}</span></h1></div>
        <div className="actions" style={{ paddingTop: 0 }}>
          <Link className="btn light" href="/admin/market-import"><Ic.upload /> Upload prices</Link>
          <Link className="btn gold" href="/admin/projects/new"><Ic.plus /> Add a project</Link>
        </div>
      </header>
      <Flash sp={sp} />

      <div className="apl-bar">
        <form className="ld-search apl-search" role="search" action="/admin/projects">
          {sp.show && <input type="hidden" name="show" value={sp.show} />}
          <label className="sr-only" htmlFor="apl-q">Search projects</label>
          <Ic.search />
          <input id="apl-q" type="search" name="q" defaultValue={sp.q ?? ""} placeholder="Search by project or developer" />
        </form>
        <div className="fd-chips" role="group" aria-label="Show">
          {[["all", "All"], ["published", "Published"], ["drafts", "Drafts"], ["attention", "Needs attention"]].map(([k, l]) => (
            <Link key={k} className="chip" href={href({ show: k === "all" ? undefined : k, need: undefined })} aria-current={show === k ? "true" : undefined}>{l}</Link>
          ))}
        </div>
      </div>
      {need && <p className="help apl-need">Showing published projects with {need === "photos" ? "no photos" : "no starting price"}. <Link href={href({ need: undefined })}>Show both</Link></p>}

      {error ? <p className="notice err">Projects couldn&rsquo;t be loaded. Refresh the page.</p> : rows.length ? (
        <div className="apl-card">
          <ProjectsTable key={`${page}-${show}-${term}-${need}`} rows={rows} offset={from} canReorder={!filtered} />
          <div className="apl-foot">
            <p className="help">
              Showing {fmtInt(from + 1)}–{fmtInt(from + rows.length)} of {fmtInt(count ?? 0)}
              {filtered ? " · clear the search and filters to change the order" : " · drag rows to change the order on the website"}
            </p>
            {pages > 1 && (
              <nav className="apl-pages" aria-label="Pages">
                {pageList.map((n, i) => (
                  <span key={n} className="apl-pg">
                    {i > 0 && n - pageList[i - 1] > 1 && <span className="apl-gap" aria-hidden="true">…</span>}
                    <Link href={href({ page: n === 1 ? undefined : String(n) })} aria-current={n === page ? "page" : undefined} aria-label={`Page ${n}`}>{n}</Link>
                  </span>
                ))}
              </nav>
            )}
          </div>
        </div>
      ) : (
        <div className="fd-empty">{filtered ? <>No projects match. <Link href="/admin/projects">Show all</Link></> : "No projects yet."}</div>
      )}
    </>
  );
}
