import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { dict, fill, fmtNum, fmtPct, formatPrice, L, lines, type Locale, yearsWord, digits } from "@/lib/i18n";
import { getProject, getProjects, mediaUrl, type Row } from "@/lib/data";
import { PayCalc } from "@/components/site/PayCalc";
import { Gallery } from "@/components/site/Gallery";
import { ShareButtons } from "@/components/site/ShareButtons";
import { DownloadIcon, GridIcon, LockIcon } from "@/components/site/Icons";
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
  const similar = await getProjects({ area: pr.area?.slug, excludeId: pr.id, perPage: 3 });
  const gallery: string[] = [pr.cover_image_url, ...((pr.gallery as string[]) ?? [])].filter(Boolean).map(mediaUrl);
  const amenities = lines(L(pr, "amenities", locale));
  const nearby = lines(L(pr, "nearby", locale)).map((l) => l.split("|").map((x) => x.trim()));
  const units: Row[] = pr.units ?? [];
  const plans: Row[] = pr.plans ?? [];
  // Projects from the market Excel files show a sample of their units; the rest is the "full price list" visitors ask for.
  const hidden = Math.max(0, (pr.units_total ?? 0) - units.length);
  const teaser = !!pr.market_sync && hidden > 0;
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
  const name = L(pr, "name", locale);
  const devName = L(dev, "name", locale);
  const areaName = L(pr.area, "name", locale);
  const m2 = locale === "ar" ? "م²" : "m²";
  const downText = down != null ? (locale === "ar" ? `${t.downShort} ${fmtPct(down, locale)}` : `${fmtPct(down, locale)} ${t.downShort}`) : "";
  const unitPlan = downText ? `${downText}${yrs ? ` · ${yearsText(yrs)}` : ""}` : "";
  const planShort = down != null ? `${fmtPct(down, locale)}${yrs ? ` · ${fmtNum(yrs, locale)} ${locale === "ar" ? yearsWord(yrs, locale) : "yrs"}` : ""}` : "";
  const calc = pr.price_from && down != null && down < 100 && yrs ? true : false;
  const book = { "data-book": "", "data-book-project": pr.id, "data-book-name": name };
  const contact = `${p}/contact`;
  const mapsUrl = pr.latitude && pr.longitude ? `https://www.google.com/maps/search/?api=1&query=${pr.latitude},${pr.longitude}` : "";
  const sections = [
    ["units", t.unitsPrices, true], ["payment", t.paymentPlans, calc || plans.length > 0],
    ["amenities", t.amenities, amenities.length > 0], ["location", t.location, true], ["developer", t.developer, !!dev],
  ] as const;
  const facts: [string, string][] = [
    [t.factPrice, pr.price_from ? formatPrice(pr.price_from, locale) : t.onRequest],
    ...(pr.size_from ? [[t.sizesFrom, `${fmtNum(pr.size_from, locale)} ${m2}`] as [string, string]] : []),
    ...(planShort ? [[t.factPlan, planShort] as [string, string]] : []),
    ...(pr.status === "ready" ? [[t.delivery, t.readyNow] as [string, string]]
      : pr.delivery_year ? [[t.delivery, fmtNum(pr.delivery_year, locale, { grouping: false })] as [string, string]] : []),
  ];

  const consult = (
    <div className="pj-consult">
      <span className="kicker">{t.consultKicker}</span>
      <h2>{t.consultTitle} <em>{name}</em></h2>
      <div className="pj-from"><span className="label">{pr.price_from ? t.fromLabel : t.priceLabel}</span><b className="num">{pr.price_from ? formatPrice(pr.price_from, locale) : t.onRequest}</b></div>
      <Link href={contact} className="btn btn--primary btn--lg" {...book}>{t.bookCallFree}</Link>
      <Link href={contact} className="btn btn-outline" {...book}>{t.getPriceList}</Link>
      <p>{t.consultNote}</p>
    </div>
  );

  return (
    <div className="on-light pj">
      {pr.is_published && <JsonLd data={ld} />}
      {!pr.is_published && (
        <div className="preview-bar" role="status">
          <b>{locale === "ar" ? "معاينة" : "Preview"}</b>
          <span>{locale === "ar" ? "هذا المشروع غير منشور. يراه المسؤولون فقط." : "This project is not published. Only admins can see this page."}</span>
          <a href={`/admin/projects/${pr.id}`}>{locale === "ar" ? "العودة للتعديل" : "Back to editing"}</a>
        </div>
      )}

      <div className="wrap pj-top">
        <nav className="pj-crumbs" aria-label="Breadcrumb">
          <Link href={p}>{t.home}</Link><span aria-hidden="true">/</span>
          <Link href={`${p}/projects`}>{t.projects}</Link><span aria-hidden="true">/</span>
          {pr.area?.slug && <><Link href={`${p}/projects?area=${pr.area.slug}`}>{areaName}</Link><span aria-hidden="true">/</span></>}
          <b aria-current="page">{name}</b>
        </nav>
        {gallery.length === 0 ? (
          <div className="gallery-wrap">
            <div className="gallery-badges"><span className="pj-badge">{t[`status_${pr.status}` as keyof typeof t]}</span></div>
            <div className="pj-noph" aria-hidden="true"><span>{name}</span>{place && <small>{place}</small>}</div>
          </div>
        ) : (
          <Gallery images={gallery} name={name} dir={locale === "ar" ? "rtl" : "ltr"} all={t.allPhotos}
            fmt={gallery.map((_, k) => fmtNum(k + 1, locale))}
            labels={{ open: t.openGallery, photo: t.photoOf, of: t.of, close: t.closeGallery, prev: t.prevPhoto, next: t.nextPhoto, more: t.morePhotos }}>
            <span className="pj-badge">{t[`status_${pr.status}` as keyof typeof t]}</span>
            {pr.is_featured && <span className="pj-badge light">✓ {t.dosePick}</span>}
          </Gallery>
        )}
      </div>

      <div className="wrap pj-body">
        <div className="pj-main">
          <div className="pj-intro">
            {dev && (
              <div className="pj-by">
                <span className={`pj-logo${dev.logo_url && dev.logo_on_dark ? " dark" : ""}`}>{dev.logo_url ? <img src={mediaUrl(dev.logo_url)} alt="" /> : devName.slice(0, 2)}</span>
                <Link href={`${p}/developers/${dev.slug}`}>{devName}</Link>
                {place && <><span aria-hidden="true">·</span><span>{place}</span></>}
              </div>
            )}
            <h1>{name}</h1>
            <p className="pj-about">{about}</p>
            <div className="pj-links">
              {pr.brochure_url && <a className="lk-line" href={mediaUrl(pr.brochure_url)} target="_blank" rel="noopener noreferrer"><DownloadIcon />{t.brochure}</a>}
              {pr.master_plan_url && <a className="lk-line" href={mediaUrl(pr.master_plan_url)} target="_blank" rel="noopener noreferrer"><GridIcon />{t.masterPlan}</a>}
              <ShareButtons path={`${p}/projects/${pr.slug}`} title={name}
                labels={{ share: t.share, copy: t.copyLink, copied: t.linkCopied, whatsapp: t.shareWhatsApp }} />
            </div>
          </div>

          <dl className="pj-facts">
            {facts.map(([k, v]) => <div key={k}><dt className="label">{k}</dt><dd className="num">{v}</dd></div>)}
          </dl>

          <nav className="pj-subnav" aria-label={t.pageSections}>
            {sections.filter((x) => x[2]).map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
          </nav>

          <section id="units" className="pj-sec">
            <div className="pj-sec-head">
              <h2 className="h-h2">{t.unitsT1}{locale === "ar" ? "" : " "}<em>{t.unitsT2}</em></h2>
              <p>{t.pricesChange}</p>
            </div>
            <div className="pj-units">
              {units.length > 0 && (
                <table>
                  <thead><tr><th scope="col">{t.unitCol}</th><th scope="col">{t.sizeCol}</th><th scope="col">{t.priceCol}</th><th scope="col">{t.planCol}</th></tr></thead>
                  <tbody>
                    {units.map((u) => (
                      <tr key={u.id}>
                        <th scope="row">{L(u, "type", locale)}{u.bedrooms ? <small> · {digits(u.bedrooms, locale)}</small> : null}</th>
                        <td className="num">{u.size_from != null ? `${fmtNum(u.size_from, locale)}${u.size_to ? ` – ${fmtNum(u.size_to, locale)}` : ""} ${m2}` : "—"}</td>
                        <td className="num pj-price">{u.price_from ? formatPrice(u.price_from, locale) : t.onRequest}</td>
                        <td className="num">{unitPlan || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <div className="pj-gate">
                <div className="pj-blur" aria-hidden="true">{[0, 1, 2].map((k) => <div key={k}><i /><i /><i /><i /></div>)}</div>
                <div className="pj-gate-in">
                  <span className="pj-lock" aria-hidden="true"><LockIcon /></span>
                  <b>{t.gateTitle}</b>
                  {teaser && <span className="num">{moreText}</span>}
                  <Link href={contact} className="btn btn--primary" {...book}>{t.getPriceList} <span className="arr" aria-hidden="true">→</span></Link>
                </div>
              </div>
            </div>
          </section>

          {(calc || plans.length > 0) && (
            <section id="payment" className="pj-sec">
              <h2 className="h-h2">{t.payT1} <em>{t.payT2}</em></h2>
              {calc && (
                <PayCalc price={Number(pr.price_from)} downPct={Number(down)} years={Number(yrs)} cashPct={pr.cash_discount_max} locale={locale}
                  basis={fill(t.basedOn, { p: formatPrice(pr.price_from, locale), d: fmtPct(down ?? 0, locale), y: yearsText(yrs ?? 0) })}
                  t={{ basedOn: t.basedOn, monthly: t.monthly, quarterly: t.quarterly, downPayment: t.downPayment, eachMonth: t.eachMonth, eachQuarter: t.eachQuarter,
                    cashDiscount: t.cashDiscount, askAdvisor: t.askAdvisor, payNote: t.payNote, payFreq: t.payFreq, upToPct: t.upToPct }} />
              )}
              {plans.length > 1 && (
                <div className="pj-plans">
                  {plans.map((pl) => (
                    <div key={pl.id} className={pl.is_highlighted ? "hl" : undefined}>
                      <span className="label">{L(pl, "name", locale)}</span>
                      <b className="num">{fmtPct(pl.down_payment_pct, locale)} {t.down}</b>
                      <span>{pl.years ? `${t.over} ${yearsText(pl.years)}` : L(pl, "note", locale)}</span>
                      {pl.years && L(pl, "note", locale) ? <small>{L(pl, "note", locale)}</small> : null}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {amenities.length > 0 && (
            <section id="amenities" className="pj-sec">
              <h2 className="h-h2">{t.amenitiesT1} <em>{name}</em></h2>
              <ul className="pj-amen">{amenities.map((a) => <li key={a}>{a}</li>)}</ul>
            </section>
          )}

          <section id="location" className="pj-sec">
            <h2 className="h-h2">{t.locT1}{t.locT1 && " "}<em>{t.locT2}</em></h2>
            <div className="pj-loc">
              <div className="pj-map">
                {pr.latitude && pr.longitude ? (
                  <iframe title={`${t.location}: ${name}`} loading="lazy"
                    src={`https://www.openstreetmap.org/export/embed.html?bbox=${pr.longitude - 0.02}%2C${pr.latitude - 0.015}%2C${Number(pr.longitude) + 0.02}%2C${Number(pr.latitude) + 0.015}&layer=mapnik&marker=${pr.latitude}%2C${pr.longitude}`} />
                ) : <span>{place || t.location}</span>}
              </div>
              <div className="pj-near">
                {nearby.length > 0 && (
                  <>
                    <span className="label">{t.nearbyLabel}</span>
                    <ul>{nearby.map(([pl, time], i) => <li key={i}><span>{pl}</span><span className="num">{time}</span></li>)}</ul>
                  </>
                )}
                {pr.latitude && pr.longitude && pr.is_published && <Link className="lk-line" href={`${p}/map?project=${pr.slug}`}>{t.mapSeeOnMap} <span className="arr" aria-hidden="true">→</span></Link>}
                {mapsUrl && <a className="lk-line" href={mapsUrl} target="_blank" rel="noopener noreferrer">{t.openMaps} <span className="arr" aria-hidden="true">→</span></a>}
              </div>
            </div>
          </section>

          {dev && (
            <section id="developer" className="pj-sec">
              <div className="pj-dev">
                <span className={`pj-dev-logo${dev.logo_url && dev.logo_on_dark ? " dark" : ""}`}>{dev.logo_url ? <img src={mediaUrl(dev.logo_url)} alt="" /> : devName}</span>
                <div>
                  <span className="kicker">{t.theDeveloper}</span>
                  <h2>{devName}</h2>
                  {L(dev, "description", locale) && <p>{L(dev, "description", locale)}</p>}
                  <Link className="lk-line" href={`${p}/developers/${dev.slug}`}>{t.allTheirProjects} <span className="arr" aria-hidden="true">→</span></Link>
                </div>
              </div>
            </section>
          )}

          <p className="pj-partner"><LockIcon /> {t.partnerLine} <Link href={`/login?next=/dashboard/projects/${pr.slug}`}>{t.partnerSignIn}</Link></p>
        </div>

        <aside className="pj-side" aria-label={t.consultKicker}>{consult}</aside>
      </div>

      {similar.rows.length > 0 && (
        <section className="pj-sim">
          <div className="wrap">
            <div className="h-head">
              <h2 className="h-h2">{t.simT1} <em>{t.simT2}</em></h2>
              <Link className="lk-line" href={pr.area?.slug ? `${p}/projects?area=${pr.area.slug}` : `${p}/projects`}>
                {areaName ? fill(t.allAreaProjects, { a: areaName }) : t.viewAllProjects} <span className="arr" aria-hidden="true">→</span>
              </Link>
            </div>
            <div className="pj-sim-grid">
              {similar.rows.map((x) => {
                const img = mediaUrl(x.cover_image_url);
                const xd = x.down_payment_pct != null ? `${fmtPct(x.down_payment_pct, locale)}${x.installment_years ? ` · ${fmtNum(x.installment_years, locale)} ${locale === "ar" ? yearsWord(x.installment_years, locale) : "yrs"}` : ""}` : "";
                return (
                  <Link key={x.id} href={`${p}/projects/${x.slug}`} className="sim">
                    <span className="sim-ph">{img && <img src={img} alt="" loading="lazy" />}<span className="pj-badge">{t[`status_${x.status}` as keyof typeof t]}</span></span>
                    <b>{L(x, "name", locale)}</b>
                    <span className="sim-where">{[L(x.developer, "name", locale), x.district, L(x.area, "name", locale)].filter(Boolean).join(" · ")}</span>
                    <span className="sim-foot">
                      <span>{x.price_from ? <>{t.fromLabel} <b className="num">{formatPrice(x.price_from, locale)}</b></> : <>{t.priceLabel} · {t.onRequest}</>}</span>
                      <span className="num">{xd}</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
