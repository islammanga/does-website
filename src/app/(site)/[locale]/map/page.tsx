// The full-screen map: every located project on the satellite map, master plans when zoomed in,
// the projects in view in a floating list, and the Projects page filters in one bar.
// ?project=<slug> opens zoomed in on one project (the project page's "See it on the map").
import Link from "next/link";
import type { Metadata } from "next";
import { dict, formatPrice, L, type Locale } from "@/lib/i18n";
import { getMasterPlans, getProjectPins, mediaUrl } from "@/lib/data";
import { BUDGETS, DESTINATIONS, LIST_TYPES, STATUS_CHIPS, destinationParam } from "@/lib/search-options";
import { mapboxToken } from "@/lib/env";
import { AutoSubmit } from "@/components/site/AutoSubmit";
import { MapView } from "@/components/site/MapView";
import { pageMeta } from "@/lib/seo";

type SP = Record<string, string | undefined>;

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = dict(locale);
  return pageMeta({ locale, path: "/map", title: t.mapPageTitle, description: t.mapPageDesc });
}

export default async function MapPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<SP> }) {
  const { locale } = await params;
  const sp = await searchParams;
  const t = dict(locale);
  const p = `/${locale}`;
  // A project link shows every project, so the chosen one is never filtered out.
  const focusSlug = sp.project && /^[a-z0-9-]{1,120}$/.test(sp.project) ? sp.project : undefined;
  const status = STATUS_CHIPS.some((s) => s.v === sp.status) ? sp.status! : "all";
  const filters = focusSlug ? { status: "all" } : { q: sp.q, area: sp.area, developer: sp.developer, status, budget: sp.budget, type: sp.type };
  const map = await getProjectPins(filters);
  const plans = await getMasterPlans(map.pins.map((r) => r.id as string));
  const pins = map.pins.map((r) => ({
    id: r.id as string, lat: Number(r.latitude), lng: Number(r.longitude), name: L(r, "name", locale), href: `${p}/projects/${r.slug}`,
    meta: L(r.area, "name", locale), price: formatPrice(r.price_from, locale), img: mediaUrl(r.cover_image_url),
    status: t[`status_${r.status}` as keyof typeof t] as string,
  }));
  const focus = focusSlug ? (map.pins.find((r) => r.slug === focusSlug)?.id as string | undefined) : undefined;
  const destOn = DESTINATIONS.find((d) => destinationParam(d) === sp.area);
  // The same filters on the Projects page.
  const grid = new URLSearchParams(Object.entries({ area: sp.area, developer: sp.developer, q: sp.q, status: status === "all" ? undefined : status, budget: sp.budget, type: sp.type })
    .filter(([, v]) => v) as [string, string][]).toString();

  return (
    <section className="mf" aria-labelledby="mf-title">
      <div className="mf-bar">
        <h1 id="mf-title">{t.mapPageTitle}</h1>
        <form className="mf-form" action={`${p}/map`} aria-label={t.filterProjects}>
          <AutoSubmit />
          {!destOn && sp.area && <input type="hidden" name="area" value={sp.area} />}
          {sp.developer && <input type="hidden" name="developer" value={sp.developer} />}
          {sp.q && <input type="hidden" name="q" value={sp.q} />}
          <label className="mf-sel"><span className="sr-only">{t.destTabs}</span>
            <select name="area" defaultValue={destOn ? destinationParam(destOn) : ""} disabled={!destOn && !!sp.area}>
              <option value="">{t.mapAllDest}</option>
              {DESTINATIONS.map((d) => <option key={d.key} value={destinationParam(d)}>{d[locale]}</option>)}
            </select>
          </label>
          <label className="mf-sel"><span className="sr-only">{t.mapStatus}</span>
            <select name="status" defaultValue={status === "all" ? "" : status}>
              {STATUS_CHIPS.map((c) => <option key={c.v} value={c.v === "all" ? "" : c.v}>{c.v === "all" ? t.mapAnyStatus : c[locale]}</option>)}
            </select>
          </label>
          <label className="mf-sel"><span className="sr-only">{t.budgetLabel}</span>
            <select name="budget" defaultValue={sp.budget ?? ""}>{BUDGETS.map((b) => <option key={b.v} value={b.v}>{b[locale]}</option>)}</select>
          </label>
          <label className="mf-sel"><span className="sr-only">{t.propertyType}</span>
            <select name="type" defaultValue={sp.type ?? ""}>{LIST_TYPES.map((b) => <option key={b.v} value={b.v}>{b[locale]}</option>)}</select>
          </label>
          <noscript><button type="submit" className="chip">{t.apply}</button></noscript>
        </form>
        <Link className="mf-back" href={`${p}/projects${grid ? `?${grid}` : ""}`}>{t.gridView} <span aria-hidden="true">→</span></Link>
      </div>
      <div className="mf-map">
        <MapView
          pins={pins} plans={plans} dir={locale === "ar" ? "rtl" : "ltr"} cta={t.viewProject} label={t.mapView} token={mapboxToken()} variant="full" focus={focus}
          text={{ inView: t.mapInView, count: t.mapCount, countOne: t.mapCountOne, satellite: t.mapSatellite, streets: t.mapStreets, draw: t.mapDraw, finish: t.mapFinish, clear: t.mapClear,
            drawHelp: t.mapDrawHelp, none: t.mapNone, onMap: t.mapOnMap, zoomIn: t.mapZoomIn, gestures: [t.mapGestureWin, t.mapGestureMac, t.mapGesturePhone], zoomOut: t.mapZoomOut, close: t.mapClose, list: t.mapList }}
        />
        {!pins.length && <p className="mf-empty" role="status">{map.total ? t.noPins : t.noProjects}</p>}
      </div>
    </section>
  );
}
