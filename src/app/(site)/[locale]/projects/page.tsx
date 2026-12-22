import Link from "next/link";
import type { Metadata } from "next";
import { dict, fmtNum, formatPrice, L, type Locale } from "@/lib/i18n";
import { getAreas, getDevelopers, getMasterPlans, getProjectPins, getProjects, mediaUrl } from "@/lib/data";
import { mapboxToken } from "@/lib/env";
import { ProjectCard } from "@/components/site/ProjectCard";
import { Pager } from "@/components/site/Pager";
import { AutoSubmit } from "@/components/site/AutoSubmit";
import { MapView } from "@/components/site/MapView";
import { GridIcon } from "@/components/site/Icons";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = dict(locale);
  return pageMeta({ locale, path: "/projects", title: t.projects, description: t.projectsIntro });
}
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
  const view = sp.view === "map" ? "map" : "grid";
  const filters = { q: sp.q, area: sp.area, developer: sp.developer, status, budget: sp.budget };
  const [areas, devs, { rows, total }, map] = await Promise.all([
    getAreas(), getDevelopers(),
    view === "grid" ? getProjects({ ...filters, sort: sp.sort, page, perPage: PER_PAGE }) : { rows: [], total: 0 },
    view === "map" ? getProjectPins(filters) : null,
  ]);
  const plans = map ? await getMasterPlans(map.pins.map((r) => r.id as string)) : [];
  const pins = (map?.pins ?? []).map((r) => ({
    id: r.id, lat: Number(r.latitude), lng: Number(r.longitude), name: L(r, "name", locale), href: `${p}/projects/${r.slug}`,
    meta: L(r.area, "name", locale), price: formatPrice(r.price_from, locale), img: mediaUrl(r.cover_image_url),
    status: t[`status_${r.status}` as keyof typeof t] as string,
  }));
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
          <div className="crumbs"><Link href={p}>{t.home}</Link><span>/</span><b style={{ color: "var(--on-dark)", fontWeight: 400 }}>{t.projects}</b></div>
          <h1 style={{ fontSize: "clamp(44px, 5vw, 72px)" }}>{t.projects}</h1>
        </div>
        <p className="muted" style={{ margin: 0, maxWidth: 420 }}>{t.projectsIntro}</p>
      </section>

      <section className="filters">
        <form key={JSON.stringify(sp)} className="wrap" action={`${p}/projects`}>
          <input type="hidden" name="status" value={status} />
          {view === "map" && <input type="hidden" name="view" value="map" />}
          <AutoSubmit />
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
        <div className="toolbar-end">
          <span style={{ fontSize: 14, color: "var(--on-dark-faint)" }}>
            {view === "map"
              ? <>{fmtNum(pins.length, locale)} {t.of} {fmtNum(map?.total ?? 0, locale)} {t.onMap}</>
              : <>{t.showing} {fmtNum(rows.length, locale)} {t.of} {fmtNum(total, locale)}</>}
          </span>
          <div className="view-toggle" role="group" aria-label={t.viewMode}>
            <Link href={qs({ view: undefined, page: "1" })} aria-current={view === "grid" ? "true" : undefined}><GridIcon />{t.gridView}</Link>
            <Link href={qs({ view: "map", page: "1" })} aria-current={view === "map" ? "true" : undefined}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
              {t.mapView}
            </Link>
          </div>
        </div>
      </section>

      <section className="wrap" style={{ paddingTop: 32 }}>
        {view === "map" ? (
          <>
            <MapView
              pins={pins} plans={plans} dir={locale === "ar" ? "rtl" : "ltr"} cta={t.viewProject} label={t.mapView} token={mapboxToken()}
              text={{ inView: t.mapInView, count: t.mapCount, countOne: t.mapCountOne, satellite: t.mapSatellite, streets: t.mapStreets, draw: t.mapDraw, finish: t.mapFinish, clear: t.mapClear, drawHelp: t.mapDrawHelp, none: t.mapNone }}
            />
            {!pins.length && <p className="empty">{(map?.total ?? 0) ? t.noPins : t.noProjects}</p>}
          </>
        ) : rows.length ? (
          <div className="cards">{rows.map((pr) => <ProjectCard key={pr.id} p={pr} locale={locale} t={t} />)}</div>
        ) : <p className="empty">{t.noProjects}</p>}
      </section>

      {view === "grid" && <Pager page={page} pages={pages} href={(n) => qs({ page: String(n) })} t={t} />}

      <section className="wrap" style={{ marginTop: 96 }}>
        <div className="locked" style={{ display: "flex", flexWrap: "wrap", gap: 24, justifyContent: "space-between", alignItems: "center" }}>
          <div><h2 style={{ fontSize: 40, marginBottom: 8 }}>{t.cantFind}</h2><p className="muted" style={{ margin: 0 }}>{t.cantFindBody}</p></div>
          <Link href={`${p}/contact`} className="btn btn-gold">{t.talkToAdvisor}</Link>
        </div>
      </section>
    </>
  );
}
