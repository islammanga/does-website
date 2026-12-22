import Link from "next/link";
import { turnstile } from "@/lib/env";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { dict, fill, fmtNum, fmtPct, formatPrice, L, lines, type Locale, yearsWord, digits } from "@/lib/i18n";
import { getProject, getProjects, mediaUrl, type Row } from "@/lib/data";
import { ProjectCard } from "@/components/site/ProjectCard";
import { LeadForm } from "@/components/site/LeadForm";
import { Gallery } from "@/components/site/Gallery";
import { ShareButtons } from "@/components/site/ShareButtons";
import { DownloadIcon, GridIcon, LockIcon, PhoneIcon, WhatsAppIcon } from "@/components/site/Icons";
import { getSettings } from "@/lib/data";
import { projectSummary } from "@/lib/project-summary";
import { crumbs, JsonLd, origin, pageMeta } from "@/lib/seo";

type Props = { params: Promise<{ locale: Locale; slug: string }>; searchParams: Promise<{ preview?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const preview = (await searchParams).preview === "1";
  const pr = await getProject(slug, { preview });
  if (!pr) return {};
  const { place, about } = projectSummary(pr, locale);
  const name = L(pr, "name", locale);
  const cover = mediaUrl(pr.cover_image_url) || mediaUrl(((pr.gallery as string[]) ?? [])[0]);
  return {
    ...(await pageMeta({ locale, path: `/projects/${slug}`, title: place ? `${name} – ${place}` : name, description: about, image: cover || undefined })),
    ...(pr.is_published && !preview ? {} : { robots: { index: false, follow: false } }),
  };
}

export default async function ProjectPage({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  const preview = (await searchParams).preview === "1";
  const pr = await getProject(slug, { preview });
  if (!pr) notFound();
  const t = dict(locale);
  const p = `/${locale}`;
  const [s, similar] = await Promise.all([
    getSettings(),
    getProjects({ area: pr.area?.slug, excludeId: pr.id, perPage: 3 }),
  ]);
  const gallery: string[] = [pr.cover_image_url, ...((pr.gallery as string[]) ?? [])].filter(Boolean).map(mediaUrl);
  const amenities = lines(L(pr, "amenities", locale));
  const nearby = lines(L(pr, "nearby", locale)).map((l) => l.split("|").map((x) => x.trim()));
  const units: Row[] = pr.units ?? [];
  const plans: Row[] = pr.plans ?? [];
  const wa = (s.whatsapp_number ?? "").replace(/[^\d]/g, "");
  // Projects from the market Excel files show a sample of their units; the rest is the "full price list" visitors ask for.
  const hidden = Math.max(0, (pr.units_total ?? 0) - units.length);
  const teaser = !!pr.market_sync && hidden > 0;
  const waText = encodeURIComponent(teaser
    ? fill(t.waPriceList, { p: L(pr, "name", locale) })
    : `${L(s, "whatsapp_message", locale)} — ${L(pr, "name", locale)}`);
  const { place, dev, down, yrs, about } = projectSummary(pr, locale);
  const yearsText = (n: number) => `${fmtNum(n, locale)} ${locale === "ar" ? yearsWord(n, locale) : "years"}`;
  const base = await origin();
  const abs = (u: string) => (u.startsWith("/") ? base + u : u);
  // For search engines: the listing (price, place, photos) and where the page sits in the site.
  const ld = [
    { "@context": "https://schema.org", "@type": "RealEstateListing", name: L(pr, "name", locale), description: about,
      url: `${base}${p}/projects/${pr.slug}`, inLanguage: locale,
      ...(gallery.length ? { image: gallery.slice(0, 6).map(abs) } : {}),
      ...(pr.price_from ? { offers: { "@type": "Offer", price: Number(pr.price_from), priceCurrency: "EGP", availability: "https://schema.org/InStock" } } : {}),
      about: { "@type": "Residence", name: L(pr, "name", locale),
        address: { "@type": "PostalAddress", ...(place ? { addressLocality: place } : {}), addressCountry: "EG" },
        ...(pr.latitude && pr.longitude ? { geo: { "@type": "GeoCoordinates", latitude: Number(pr.latitude), longitude: Number(pr.longitude) } } : {}) },
      ...(dev ? { provider: { "@type": "Organization", name: L(dev, "name", locale), url: `${base}${p}/developers/${dev.slug}` } } : {}),
    },
    crumbs(base, [[t.home, p], [t.projects, `${p}/projects`], [L(pr, "name", locale), `${p}/projects/${pr.slug}`]]),
  ];
  const moreText = hidden === 1 ? t.moreUnitsOne
    : fill(t.moreUnits, { n: fmtNum(hidden, locale), w: hidden >= 3 && hidden <= 10 ? "وحدات أخرى" : "وحدة أخرى" });
  const sections = [
    ["overview", t.overview, true], ["units", t.unitsPrices, units.length > 0], ["payment", t.paymentPlans, plans.length > 0],
    ["amenities", t.amenities, amenities.length > 0], ["location", t.location, true], ["members", t.partnerDetails, true],
  ] as const;

  return (
    <>
      {pr.is_published && <JsonLd data={ld} />}
      {!pr.is_published && (
        <div className="preview-bar" role="status">
          <b>{locale === "ar" ? "معاينة" : "Preview"}</b>
          <span>{locale === "ar" ? "هذا المشروع غير منشور. يراه المسؤولون فقط." : "This project is not published. Only admins can see this page."}</span>
          <a href={`/admin/projects/${pr.id}`}>{locale === "ar" ? "العودة للتعديل" : "Back to editing"}</a>
        </div>
      )}
      <section className="wrap" style={{ paddingBlock: "40px 32px" }}>
        <div className="crumbs"><Link href={p}>{t.home}</Link><span>/</span><Link href={`${p}/projects`}>{t.projects}</Link><span>/</span><b style={{ color: "var(--on-dark)", fontWeight: 400 }}>{L(pr, "name", locale)}</b></div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 32, flexWrap: "wrap" }}>
          <div>
            <span className="tag">{t[`status_${pr.status}` as keyof typeof t]}</span>
            <h1 style={{ fontSize: "clamp(44px, 5.5vw, 80px)", lineHeight: 1 }}>{L(pr, "name", locale)}</h1>
            <div className="muted" style={{ marginTop: 14, fontSize: 15 }}>
              {dev && <>{t.by} <Link href={`${p}/developers/${dev.slug}`}>{L(dev, "name", locale)}</Link></>}
              {place && <><span style={{ margin: "0 8px", color: "#5e574a" }}>|</span>{place}</>}
            </div>
          </div>
          <div style={{ textAlign: "end" }}>
            <div className="label">{t.startingFrom}</div>
            <div className="num" style={{ fontFamily: "var(--font-display)", fontSize: 44, color: "var(--gold)", lineHeight: 1.1 }}>{formatPrice(pr.price_from, locale)}</div>
            <ShareButtons
              path={`${p}/projects/${pr.slug}`}
              title={L(pr, "name", locale)}
              labels={{ share: t.share, copy: t.copyLink, copied: t.linkCopied, whatsapp: t.shareWhatsApp }}
            />
          </div>
        </div>
      </section>

      <section className="wrap">
        {gallery.length === 0 ? (
          <div className="photo ph-hero" aria-hidden="true">
            <span className="ph-name">{L(pr, "name", locale)}</span>
            {place && <span className="ph-place">{place}</span>}
          </div>
        ) : <Gallery
          images={gallery}
          name={L(pr, "name", locale)}
          dir={locale === "ar" ? "rtl" : "ltr"}
          fmt={gallery.map((_, k) => fmtNum(k + 1, locale))}
          labels={{ open: t.openGallery, photo: t.photoOf, of: t.of, close: t.closeGallery, prev: t.prevPhoto, next: t.nextPhoto, more: t.morePhotos }}
        />}
      </section>

      <section className="wrap" style={{ paddingTop: 40 }}>
        <div className="facts">
          {pr.delivery_year && <div><span>{t.delivery}</span><b className="num">{fmtNum(pr.delivery_year, locale, { grouping: false })}</b></div>}
          {pr.land_area_acres && <div><span>{t.landArea}</span><b className="num">{fmtNum(pr.land_area_acres, locale)} {t.acres}</b></div>}
          {L(pr, "unit_types", locale) && <div><span>{t.unitTypes}</span><b>{L(pr, "unit_types", locale)}</b></div>}
          {pr.size_from ? <div><span>{t.sizesFrom}</span><b className="num">{fmtNum(pr.size_from, locale)} {locale === "ar" ? "م²" : "m²"}</b></div> : null}
          {down != null && <div><span>{t.downPayment}</span><b className="num">{t.from} {fmtPct(down, locale)}</b></div>}
          {yrs ? <div><span>{t.installments}</span><b className="num">{t.upTo} {fmtNum(yrs, locale)} {yearsWord(yrs, locale)}</b></div> : null}
          {pr.cash_discount_max ? <div><span>{t.cashDiscount}</span><b className="num">{fill(t.upToPct, { n: fmtPct(pr.cash_discount_max, locale) })}</b></div> : null}
        </div>
      </section>

      <div className="wrap detail-body">
        <div className="detail-main">
          <nav className="subnav" aria-label={t.overview}>
            {sections.filter((x) => x[2]).map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
          </nav>

          <section id="overview" className="block" style={{ paddingTop: 56 }}>
            <h2>{t.overview}</h2>
            <p className="muted" style={{ margin: "0 0 32px", maxWidth: 680, whiteSpace: "pre-line" }}>{about}</p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              {pr.brochure_url && <a className="btn btn-ghost" href={mediaUrl(pr.brochure_url)} target="_blank" rel="noopener noreferrer"><DownloadIcon />{t.brochure}</a>}
              {pr.master_plan_url && <a className="btn btn-ghost" href={mediaUrl(pr.master_plan_url)} target="_blank" rel="noopener noreferrer"><GridIcon />{t.masterPlan}</a>}
            </div>
          </section>

          {units.length > 0 && (
            <section id="units" className="block">
              <h2>{t.unitsPrices}</h2>
              <table className="table">
                <thead><tr><th scope="col" style={{ width: "28%" }}>{t.unitType}</th><th scope="col" style={{ width: "18%" }}>{t.bedrooms}</th><th scope="col" style={{ width: "24%" }}>{t.size}</th><th scope="col" className="end" style={{ width: "30%" }}>{t.startingFrom}</th></tr></thead>
                <tbody>
                  {units.map((u) => (
                    <tr key={u.id}>
                      <th scope="row" style={{ color: "var(--on-dark-strong)", fontWeight: 600 }}>{L(u, "type", locale)}</th>
                      <td className="muted">{digits(u.bedrooms, locale)}</td>
                      <td className="muted num">{u.size_from != null ? fmtNum(u.size_from, locale) : ""}{u.size_to ? ` – ${fmtNum(u.size_to, locale)}` : ""} {locale === "ar" ? "م²" : "m²"}</td>
                      <td className="end num" style={{ color: "var(--gold)", fontWeight: 600 }}>{formatPrice(u.price_from, locale)}</td>
                    </tr>
                  ))}
                  {teaser && [0, 1, 2].map((k) => (
                    <tr key={`lock${k}`} className="row-locked" aria-hidden="true">
                      <th scope="row"><i /></th><td><i /></td><td><i /></td><td className="end"><LockIcon /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {teaser && (
                <div className="more-units">
                  <div><b className="num">{moreText}</b><span className="muted">{t.sampleUnits}</span></div>
                  <a href="#enquire" className="btn btn-gold">{t.getPriceList}</a>
                </div>
              )}
              <p style={{ margin: "14px 0 0", fontSize: 13, color: "var(--on-dark-faint)" }}>{t.pricesNote}</p>
            </section>
          )}

          {plans.length > 0 && (
            <section id="payment" className="block">
              <h2>{t.paymentPlans}</h2>
              <div className="plans">
                {plans.map((pl) => (
                  <div key={pl.id} className={`plan${pl.is_highlighted ? " hl" : ""}`}>
                    <div className="label" style={pl.is_highlighted ? { color: "var(--gold)" } : undefined}>{L(pl, "name", locale)}</div>
                    <b className="num">{fmtPct(pl.down_payment_pct, locale)} {t.down}</b>
                    <div className="muted" style={{ fontSize: 14 }}>{pl.years ? `${t.over} ${fmtNum(pl.years, locale)} ${yearsWord(pl.years, locale)}` : L(pl, "note", locale)}</div>
                    {pl.years && L(pl, "note", locale) ? <div className="muted plan-note">{L(pl, "note", locale)}</div> : null}
                  </div>
                ))}
              </div>
            </section>
          )}

          {amenities.length > 0 && (
            <section id="amenities" className="block">
              <h2>{t.amenities}</h2>
              <div className="amenities">{amenities.map((a) => <div key={a}>{a}</div>)}</div>
            </section>
          )}

          <section id="location" className="block">
            <h2>{t.location}</h2>
            <div className="locbox">
              <div className="map photo">
                {pr.latitude && pr.longitude ? (
                  <iframe
                    title={t.location}
                    loading="lazy"
                    src={`https://www.openstreetmap.org/export/embed.html?bbox=${pr.longitude - 0.02}%2C${pr.latitude - 0.015}%2C${Number(pr.longitude) + 0.02}%2C${Number(pr.latitude) + 0.015}&layer=mapnik&marker=${pr.latitude}%2C${pr.longitude}`}
                  />
                ) : (L(pr.area, "name", locale) || t.location)}
              </div>
              {nearby.length > 0 && <ul>{nearby.map(([place, time], i) => <li key={i}><span>{place}</span><span className="num">{time}</span></li>)}</ul>}
            </div>
          </section>

          <section id="members" className="block">
            <div className="locked">
              <div style={{ display: "flex", alignItems: "center", gap: 12, color: "var(--gold)", fontSize: 12, fontWeight: 600, letterSpacing: ".2em", textTransform: "uppercase", marginBottom: 16 }}><LockIcon />{t.partnersOnly}</div>
              <h2 style={{ fontSize: 36, marginBottom: 12 }}>{t.partnersTitle}</h2>
              <p className="muted" style={{ margin: 0, maxWidth: 560 }}>{t.partnersBody}</p>
              <div className="locked-grid" aria-hidden="true">
                {[t.unitsAvailable, t.pricePerM2, t.commission, t.documents].map((x) => <div key={x}>{x}<i /></div>)}
              </div>
              <Link href={`/login?next=/dashboard/projects/${pr.slug}`} className="btn btn-gold">{t.partnerSignIn}</Link>
            </div>
          </section>

          {dev && (
            <section className="block">
              <div className="devcard">
                <div className="logo-box">{dev.logo_url ? <img src={mediaUrl(dev.logo_url)} alt={L(dev, "name", locale)} /> : L(dev, "name", locale)}</div>
                <div style={{ flex: "1 1 280px" }}>
                  <div className="label">{t.developer}</div>
                  <div style={{ fontFamily: "var(--font-display)", fontSize: 30, color: "var(--on-dark-strong)", lineHeight: 1.2 }}>{L(dev, "name", locale)}</div>
                  {L(dev, "description", locale) && <p className="muted" style={{ margin: "6px 0 0", fontSize: 15 }}>{L(dev, "description", locale)}</p>}
                </div>
                <Link href={`${p}/developers/${dev.slug}`} className="link-line">{t.allByDeveloper}</Link>
              </div>
            </section>
          )}
        </div>

        <aside className="detail-side" id="enquire">
          <h2 style={{ fontSize: 30, marginBottom: 6 }}>{teaser ? t.priceListTitle : t.interested}</h2>
          <p className="muted" style={{ margin: "0 0 18px", fontSize: 14 }}>{teaser ? t.priceListBody : t.leaveNumber}</p>
          {teaser && <ul className="ticks">{t.priceListItems.split("|").map((x) => <li key={x}>{x}</li>)}</ul>}
          <LeadForm t={t} projectId={pr.id} source={`${p}/projects/${pr.slug}`}
            unitTypes={teaser ? (L(pr, "unit_types", locale) || "").split(/[,،]\s*/).filter(Boolean) : units.map((u) => L(u, "type", locale))}
            message={teaser ? t.priceListMsg : undefined} submitLabel={teaser ? t.getPriceList : undefined}
            turnstileKey={turnstile()?.siteKey} />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 12 }}>
            {wa && <a className="btn btn-ghost" href={`https://wa.me/${wa}?text=${waText}`} target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={18} />{t.whatsapp}</a>}
            {s.phone_number && <a className="btn btn-ghost" href={`tel:${s.phone_number}`}><PhoneIcon size={18} />{t.call}</a>}
          </div>
        </aside>
      </div>

      {similar.rows.length > 0 && (
        <section className="wrap" style={{ paddingTop: 104 }}>
          <div className="section-head" style={{ marginBottom: 32 }}>
            <h2 style={{ fontSize: 44 }}>{t.similar}</h2>
            <Link href={`${p}/projects`} className="link-line">{t.viewAllProjects}</Link>
          </div>
          <div className="cards">{similar.rows.map((x) => <ProjectCard key={x.id} p={x} locale={locale} t={t} compact />)}</div>
        </section>
      )}
    </>
  );
}
