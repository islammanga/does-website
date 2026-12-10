import Link from "next/link";
import type { Metadata } from "next";
import { dict, L, type Locale } from "@/lib/i18n";
import { getAreas, getDevelopers, getProjects } from "@/lib/data";
import { ProjectCard } from "@/components/site/ProjectCard";

export const metadata: Metadata = { title: "Projects" };
const PER_PAGE = 9;
const STATUSES = ["all", "new_launch", "under_construction", "ready"] as const;
const BUDGETS = [
  { v: "", en: "Any budget", ar: "أي ميزانية" },
  { v: "0-5000000", en: "Up to EGP 5M", ar: "حتى 5 مليون" },
  { v: "5000000-10000000", en: "EGP 5M – 10M", ar: "5 – 10 مليون" },
  { v: "10000000-", en: "Above EGP 10M", ar: "أكثر من 10 مليون" },
];

type SP = Record<string, string | undefined>;

export default async function ProjectsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<SP> }) {
  const { locale } = await params;
  const sp = await searchParams;
  const t = dict(locale);
  const p = `/${locale}`;
  const page = Math.max(1, Number(sp.page) || 1);
  const status = STATUSES.includes(sp.status as any) ? sp.status! : "all";
  const [areas, devs, { rows, total }] = await Promise.all([
    getAreas(), getDevelopers(),
    getProjects({ q: sp.q, area: sp.area, developer: sp.developer, status, budget: sp.budget, sort: sp.sort, page, perPage: PER_PAGE }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const qs = (patch: SP) => {
    const u = new URLSearchParams();
    Object.entries({ ...sp, ...patch }).forEach(([k, v]) => { if (v && !(k === "page" && v === "1")) u.set(k, v); });
    const s = u.toString();
    return `${p}/projects${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <section className="wrap" style={{ paddingBlock: "56px 40px", display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 24, flexWrap: "wrap" }}>
        <div>
          <div className="crumbs"><Link href={p}>{t.home}</Link><span>/</span><b style={{ color: "var(--text)", fontWeight: 400 }}>{t.projects}</b></div>
          <h1 style={{ fontSize: "clamp(44px, 5vw, 72px)" }}>{t.projects}</h1>
        </div>
        <p className="muted" style={{ margin: 0, maxWidth: 420 }}>{t.projectsIntro}</p>
      </section>

      <section className="filters">
        <form className="wrap" action={`${p}/projects`}>
          <input type="hidden" name="status" value={status} />
          <label><span className="label">{t.search}</span><input type="search" name="q" defaultValue={sp.q} placeholder={t.searchPlaceholder} /></label>
          <label><span className="label">{t.area}</span>
            <select name="area" defaultValue={sp.area ?? ""}><option value="">{t.anyArea}</option>{areas.map((a) => <option key={a.id} value={a.slug}>{L(a, "name", locale)}</option>)}</select>
          </label>
          <label><span className="label">{t.developer}</span>
            <select name="developer" defaultValue={sp.developer ?? ""}><option value="">{t.anyDeveloper}</option>{devs.map((d) => <option key={d.id} value={d.slug}>{L(d, "name", locale)}</option>)}</select>
          </label>
          <label><span className="label">{locale === "ar" ? "الميزانية" : "Budget"}</span>
            <select name="budget" defaultValue={sp.budget ?? ""}>{BUDGETS.map((b) => <option key={b.v} value={b.v}>{b[locale]}</option>)}</select>
          </label>
          <label><span className="label">{locale === "ar" ? "الترتيب" : "Sort"}</span>
            <select name="sort" defaultValue={sp.sort ?? ""}>
              <option value="">{locale === "ar" ? "الأحدث" : "Newest"}</option>
              <option value="price_asc">{locale === "ar" ? "السعر: من الأقل" : "Price: low to high"}</option>
              <option value="price_desc">{locale === "ar" ? "السعر: من الأعلى" : "Price: high to low"}</option>
            </select>
          </label>
          <button type="submit" className="btn btn-gold">{t.apply}</button>
        </form>
      </section>

      <section className="wrap toolbar">
        <div className="pills">
          {STATUSES.map((s) => (
            <Link key={s} href={qs({ status: s, page: "1" })} className="pill" aria-current={s === status ? "true" : undefined}>
              {s === "all" ? t.all : t[`status_${s}` as const]}
            </Link>
          ))}
        </div>
        <span style={{ fontSize: 14, color: "var(--text-faint)" }}>{t.showing} {rows.length} {t.of} {total}</span>
      </section>

      <section className="wrap" style={{ paddingTop: 32 }}>
        {rows.length ? (
          <div className="cards">{rows.map((pr) => <ProjectCard key={pr.id} p={pr} locale={locale} t={t} />)}</div>
        ) : <p className="empty">{t.noProjects}</p>}
      </section>

      {pages > 1 && (
        <nav className="pager wrap num" aria-label="Pagination">
          {page > 1 && <Link href={qs({ page: String(page - 1) })} aria-label="Previous page">‹</Link>}
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <Link key={n} href={qs({ page: String(n) })} aria-current={n === page ? "page" : undefined}>{n}</Link>
          ))}
          {page < pages && <Link href={qs({ page: String(page + 1) })} aria-label="Next page">›</Link>}
        </nav>
      )}

      <section className="wrap" style={{ marginTop: 96 }}>
        <div className="locked" style={{ display: "flex", flexWrap: "wrap", gap: 24, justifyContent: "space-between", alignItems: "center" }}>
          <div><h2 style={{ fontSize: 40, marginBottom: 8 }}>{t.cantFind}</h2><p className="muted" style={{ margin: 0 }}>{t.cantFindBody}</p></div>
          <Link href={`${p}/contact`} className="btn btn-gold">{t.talkToAdvisor}</Link>
        </div>
      </section>
    </>
  );
}
