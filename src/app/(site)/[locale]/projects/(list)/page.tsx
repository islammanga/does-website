// Projects (grid and map): design/source/Projects.dc.html and ProjectsAr.dc.html.
import Link from "next/link";
import type { Metadata } from "next";
import { digits, dict, fill, fmtNum, fmtPct, formatPrice, L, type Dict, type Locale, yearsWord } from "@/lib/i18n";
import { getAreaCounts, getAreas, getCounts, getDevelopers, getMasterPlans, getProjectPins, getProjects, mediaUrl, type Row } from "@/lib/data";
import { BUDGETS, DESTINATIONS, LIST_TYPES, STATUS_CHIPS, destinationParam } from "@/lib/search-options";
import { mapboxToken } from "@/lib/env";
import { AutoSubmit } from "@/components/site/AutoSubmit";
import { MapView } from "@/components/site/MapView";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = dict(locale);
  return pageMeta({ locale, path: "/projects", title: t.projects, description: t.projectsIntro });
}

const STEP = 12; // cards per "Load more"
/** Card sizes in the grid: [columns, rows, name size]. Repeats every 12 cards, as in the design. */
const PATTERN: [number, number, string][] = [[2, 2, "66px"], [1, 2, "48px"], [1, 1, "34px"], [1, 1, "34px"], [2, 1, "46px"], [1, 1, "34px"], [1, 2, "48px"], [2, 2, "66px"], [1, 1, "34px"], [1, 1, "34px"], [2, 1, "46px"], [2, 1, "46px"]];
/** Background tones for cards without a photo (warm, and blue-green by the sea). */
const TONES = ["#2E2820", "#29241D", "#33291F", "#25211B", "#2B2620", "#1F2A2B", "#24282A", "#2C2721"];

type SP = Record<string, string | undefined>;

function CollectionCard({ p, i, n, locale, t }: { p: Row; i: number; n: number; locale: Locale; t: Dict }) {
  const [cs, rs, fs] = PATTERN[i % PATTERN.length];
  const img = mediaUrl(p.cover_image_url);
  const where = [p.district, L(p.area, "name", locale)].filter(Boolean).join(" · ");
  const dev = L(p.developer, "name", locale);
  const plan = p.down_payment_pct != null
    ? `${fmtPct(p.down_payment_pct, locale)}${p.installment_years != null ? ` · ${fmtNum(p.installment_years, locale)} ${yearsWord(p.installment_years, locale)}` : ""}` : "";
  const size = p.size_from ? (locale === "ar" ? `من ${fmtNum(p.size_from, locale)} م²` : `from ${fmtNum(p.size_from, locale)} m²`) : "";
  const has = p.price_from != null;
  return (
    <Link href={`/${locale}/projects/${p.slug}`} className={`cell pc${rs > 1 ? " big" : ""}`}
      style={{ gridColumn: `span ${cs}`, gridRow: `span ${rs}`, ["--i" as string]: i } as React.CSSProperties}>
      <div className="pc-ph" aria-hidden="true" style={{ background: TONES[i % TONES.length] }}>{img && <img src={img} alt="" loading={i < 4 ? "eager" : "lazy"} />}</div>
      <div className="pc-shade" aria-hidden="true" />
      <div className="pc-fr" aria-hidden="true"><i className="t" /><i className="r" /><i className="b" /><i className="l" /></div>
      <div className="pc-top">
        <span className="pc-num" aria-hidden="true">{digits(`${String(i + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`, locale)}</span>
        <span className="pc-tags">
          {p.is_featured && <span className="pc-tag pick">{t.dosePick}</span>}
          <span className="pc-tag">{t[`status_${p.status}` as keyof Dict]}</span>
        </span>
      </div>
      <div className="pc-body">
        {where && <span className="pc-where">{where}</span>}
        <span className="pc-name" style={{ fontSize: fs }}>{L(p, "name", locale)}</span>
        {dev && <span className="pc-dev">{fill(t.byDev, { d: dev })}</span>}
        {(size || plan) && (
          <div className="pc-more"><div>
            {size && <span><span>{t.sizesLabel} </span>{size}</span>}
            {plan && <span><span>{t.planLabel} </span>{plan}</span>}
          </div></div>
        )}
        <div className="pc-foot">
          <span><span className="pc-from">{has ? t.fromLabel : t.priceLabel}</span><span className="pc-price">{has ? formatPrice(p.price_from, locale) : t.onRequest}</span></span>
          <span className="pc-go" aria-hidden="true">→</span>
        </div>
      </div>
    </Link>
  );
}

export default async function ProjectsPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<SP> }) {
  const { locale } = await params;
  const sp = await searchParams;
  const t = dict(locale);
  const p = `/${locale}`;
  const more = Math.min(20, Math.max(1, Number(sp.more) || 1));
  const status = STATUS_CHIPS.some((s) => s.v === sp.status) || ["new_launch", "under_construction"].includes(sp.status ?? "") ? sp.status! : "all";
  const view = sp.view === "map" ? "map" : "grid";
  const filters = { q: sp.q, area: sp.area, developer: sp.developer, status, budget: sp.budget, type: sp.type };
  const [areas, devs, counts, areaCounts, { rows, total }, map] = await Promise.all([
    getAreas(), sp.developer ? getDevelopers() : Promise.resolve([] as Row[]), getCounts(), getAreaCounts(),
    view === "grid" ? getProjects({ ...filters, sort: sp.sort, page: 1, perPage: STEP * more }) : { rows: [], total: 0 },
    view === "map" ? getProjectPins(filters) : null,
  ]);
  const plans = map ? await getMasterPlans(map.pins.map((r) => r.id as string)) : [];
  const pins = (map?.pins ?? []).map((r) => ({
    id: r.id, lat: Number(r.latitude), lng: Number(r.longitude), name: L(r, "name", locale), href: `${p}/projects/${r.slug}`,
    meta: L(r.area, "name", locale), price: formatPrice(r.price_from, locale), img: mediaUrl(r.cover_image_url),
    status: t[`status_${r.status}` as keyof typeof t] as string,
  }));
  const qs = (patch: SP) => {
    const u = new URLSearchParams();
    Object.entries({ ...sp, ...patch }).forEach(([k, v]) => { if (v && !(k === "more" && v === "1") && !(k === "status" && v === "all")) u.set(k, v); });
    const s = u.toString();
    return `${p}/projects${s ? `?${s}` : ""}`;
  };
  const n = (x: number) => fmtNum(x, locale);
  // The full-screen map with the same filters.
  const fullMap = qs({ view: undefined, more: undefined, sort: undefined }).replace(`${p}/projects`, `${p}/map`);

  // Destination tabs with how many projects each has.
  const tabs = [
    { key: "all", label: t.all, area: undefined as string | undefined, count: counts.projects },
    ...DESTINATIONS.map((d) => ({ key: d.key, label: d[locale], area: destinationParam(d), count: d.areas.reduce((s, a) => s + (areaCounts[a] ?? 0), 0) })),
  ];
  const tabOn = tabs.find((x) => x.area === sp.area)?.key ?? (sp.area ? "" : "all");
  // Filters that came from elsewhere (a developer's page, a search, one area): shown so they can be removed.
  const extra = [
    sp.developer && { k: "developer", label: L(devs.find((d) => d.slug === sp.developer), "name", locale) || sp.developer },
    sp.q && { k: "q", label: fill(t.searchFor, { q: sp.q }) },
    sp.area && !tabOn && { k: "area", label: sp.area.split(",").map((s) => L(areas.find((a) => a.slug === s), "name", locale) || s).join(" · ") },
  ].filter(Boolean) as { k: string; label: string }[];
  const shown = view === "map" ? pins.length : total;

  return (
    <>
      <section className="pl-hero">
        <div className="wrap">
          <div className="pl-hero-text">
            <p className="kicker">{t.collKicker}</p>
            <h1>{t.collTitle} <em>{t.collAccent}</em></h1>
            <p>{t.collSub}</p>
          </div>
          <div className="pl-stats">
            <div><span>{n(counts.projects)}</span><span>{t.statProjects}</span></div>
            <div><span>{n(counts.developers)}</span><span>{t.statDevelopers}</span></div>
            <div><span>{n(DESTINATIONS.length)}</span><span>{t.statDestinations}</span></div>
          </div>
        </div>
        <div className="pl-line" aria-hidden="true" />
      </section>

      <section className="on-light pl-filters" aria-label={t.filterProjects}>
        <div className="wrap">
          <nav className="pl-tabs" aria-label={t.destTabs}>
            {tabs.map((x) => (
              <Link key={x.key} href={qs({ area: x.area, more: undefined })} className={`pl-tab${tabOn === x.key ? " on" : ""}`} aria-current={tabOn === x.key ? "true" : undefined} scroll={false}>
                {x.label}<span>{n(x.count)}</span>
              </Link>
            ))}
          </nav>
          <div className="pl-tools">
            <form key={JSON.stringify(sp)} className="pl-chips" action={`${p}/projects`}>
              <AutoSubmit />
              {Object.entries({ ...sp, status: status === "all" ? undefined : status }).filter(([k, v]) => v && ["area", "developer", "q", "view", "sort", "status"].includes(k)).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
              {STATUS_CHIPS.map((c) => (
                <Link key={c.v} href={qs({ status: c.v, more: undefined })} className="chip" aria-current={status === c.v ? "true" : undefined} scroll={false}>{c[locale]}</Link>
              ))}
              <label className="pl-select"><span className="sr-only">{t.budgetLabel}</span>
                <select name="budget" defaultValue={sp.budget ?? ""}>{BUDGETS.map((b) => <option key={b.v} value={b.v}>{b[locale]}</option>)}</select>
              </label>
              <label className="pl-select"><span className="sr-only">{t.propertyType}</span>
                <select name="type" defaultValue={sp.type ?? ""}>{LIST_TYPES.map((b) => <option key={b.v} value={b.v}>{b[locale]}</option>)}</select>
              </label>
              <noscript><button type="submit" className="chip">{t.apply}</button></noscript>
              {extra.map((x) => (
                <Link key={x.k} href={qs({ [x.k]: undefined, more: undefined })} className="chip chip--on" aria-label={`${t.removeFilter}: ${x.label}`}>{x.label} <span aria-hidden="true">×</span></Link>
              ))}
            </form>
            <div className="pl-view">
              <span className="pl-count"><b>{n(shown)}</b> {fill(t.nProjects, { n: "" }).trim()}</span>
              <div className="seg" role="group" aria-label={t.viewMode}>
                <Link href={qs({ view: undefined, more: undefined })} aria-current={view === "grid" ? "true" : undefined} scroll={false}>{t.gridView}</Link>
                <Link href={qs({ view: "map", more: undefined })} aria-current={view === "map" ? "true" : undefined} scroll={false}>{t.mapView}</Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="on-light pl-body">
        {view === "map" ? (
          <section className="wrap pl-map">
            <MapView
              pins={pins} plans={plans} dir={locale === "ar" ? "rtl" : "ltr"} cta={t.viewProject} label={t.mapView} token={mapboxToken()}
              text={{ inView: t.mapInView, count: t.mapCount, countOne: t.mapCountOne, satellite: t.mapSatellite, streets: t.mapStreets, draw: t.mapDraw, finish: t.mapFinish, clear: t.mapClear, drawHelp: t.mapDrawHelp, none: t.mapNone, onMap: t.mapOnMap, zoomIn: t.mapZoomIn, gestures: [t.mapGestureWin, t.mapGestureMac, t.mapGesturePhone], zoomOut: t.mapZoomOut, close: t.mapClose }}
            />
            {!pins.length && <p className="pl-empty">{(map?.total ?? 0) ? t.noPins : t.noProjects}</p>}
            <p className="pl-full"><Link className="lk-line" href={fullMap}>{t.mapFull} <span className="arr" aria-hidden="true">→</span></Link></p>
          </section>
        ) : (
          <section className="wrap pl-grid-wrap" aria-label={t.projects}>
            {rows.length ? (
              <div className="coll">
                {rows.flatMap((pr, i) => {
                  const card = <CollectionCard key={pr.id} p={pr} i={i} n={total} locale={locale} t={t} />;
                  const adv = (
                    <div key="adv" className="cell adv">
                      <span className="adv-ring" aria-hidden="true" /><span className="adv-ring small" aria-hidden="true" />
                      <span className="kicker">{t.advKicker}</span>
                      <span className="adv-title">{t.advTitle} <em>{t.advAccent}</em> {t.advEnd}</span>
                      <Link href={`${p}/contact`} className="btn btn--primary" data-book="">{t.bookCallFree}</Link>
                    </div>
                  );
                  return i === 4 || (i === rows.length - 1 && rows.length <= 4) ? [card, adv] : [card];
                })}
              </div>
            ) : <p className="pl-empty">{t.noProjects}</p>}
            {rows.length > 0 && (
              <div className="pl-more">
                <span>{fill(t.showingOf, { a: n(rows.length), b: n(total) })}</span>
                <span className="pl-progress" aria-hidden="true"><i style={{ width: `${Math.round((rows.length / Math.max(1, total)) * 100)}%` }} /></span>
                {rows.length < total && <Link href={qs({ more: String(more + 1) })} className="btn btn--outline btn--lg" scroll={false}>{t.loadMore}</Link>}
              </div>
            )}
          </section>
        )}
      </div>
    </>
  );
}
