// Home page: design/source/Home.dc.html (English) and HomeAr.dc.html (Arabic).
import Link from "next/link";
import type { Metadata } from "next";
import { digits, dict, fill, fmtNum, fmtPct, formatPrice, L, type Dict, type Locale, yearsWord } from "@/lib/i18n";
import { getAreas, getCounts, getDevelopers, getProjects, getSettings, getSpotlight, mediaUrl, type Row } from "@/lib/data";
import { BUDGETS, DESTINATIONS, TYPES, destinationParam } from "@/lib/search-options";
import { turnstile } from "@/lib/env";
import { JsonLd, origin, pageMeta } from "@/lib/seo";
import { Destinations } from "@/components/site/home/Destinations";
import { Spotlight } from "@/components/site/home/Spotlight";
import { Shortlist } from "@/components/site/home/Shortlist";
import { WhatsAppIcon, PhoneIcon } from "@/components/site/Icons";
import { telHref } from "@/lib/phone";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = dict(locale);
  const s = await getSettings();
  return pageMeta({ locale, path: "", title: t.metaHomeTitle, absolute: true,
    description: L(s, "hero_subtitle", locale) || t.metaHomeDesc, image: mediaUrl(s.hero_image_url) || undefined });
}

/** "01" in the visitor's digits. */
const nn = (n: number, locale: Locale) => digits(String(n).padStart(2, "0"), locale);

/** A headline with its accent phrase: the line after a line break, or else the words after the last comma. */
function splitTitle(text: string): [string, string] {
  const lines = text.split(/\n+/).map((x) => x.trim()).filter(Boolean);
  if (lines.length > 1) return [lines.slice(0, -1).join(" "), lines[lines.length - 1]];
  const i = Math.max(text.lastIndexOf(","), text.lastIndexOf("،"));
  return i > 0 && i < text.length - 1 ? [text.slice(0, i + 1), text.slice(i + 1).trim()] : [text, ""];
}

function FeatureCard({ p, locale, t }: { p: Row; locale: Locale; t: Dict }) {
  const img = mediaUrl(p.cover_image_url);
  const place = [p.district, L(p.area, "name", locale)].filter(Boolean).join(" · ");
  return (
    <Link href={`/${locale}/projects/${p.slug}`} className="fcard" data-reveal-child>
      <div className="fcard-photo">
        {img ? <img src={img} alt="" loading="lazy" /> : <span className="fcard-ph" aria-hidden="true"><b>{L(p, "name", locale)}</b>{place}</span>}
        <span className="ftag ftag--status">{t[`status_${p.status}` as keyof Dict]}</span>
        {p.cash_discount_max ? <span className="ftag ftag--offer">{fill(t.cashBadge, { n: fmtPct(p.cash_discount_max, locale) })}</span> : null}
      </div>
      <div className="fcard-name">
        <span className="fcard-title">{L(p, "name", locale)}</span>
        <span className="fcard-place">{[L(p.developer, "name", locale), place].filter(Boolean).join(" · ")}</span>
      </div>
      <div className="fcard-foot">
        <span><span className="fcard-label">{t.startingFrom}</span><span className="fcard-price num">{formatPrice(p.price_from, locale)}</span></span>
        {(p.down_payment_pct != null || p.installment_years != null) && (
          <span className="fcard-plan num">
            {p.down_payment_pct != null && <>{locale === "ar" ? `${t.downWord} ${fmtPct(p.down_payment_pct, locale)}` : `${fmtPct(p.down_payment_pct, locale)} ${t.downWord}`}<br /></>}
            {p.installment_years != null && `${fmtNum(p.installment_years, locale)} ${locale === "ar" ? yearsWord(p.installment_years, locale) : "years"}`}
          </span>
        )}
      </div>
    </Link>
  );
}

export default async function Home({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const t = dict(locale);
  const p = `/${locale}`;
  const [s, areas, allDevs, featured, spot, counts] = await Promise.all([
    getSettings(), getAreas(), getDevelopers(), getProjects({ featured: true, perPage: 4 }), getSpotlight(), getCounts(),
  ]);
  const heroImg = mediaUrl(s.hero_image_url);
  const base = await origin();
  const wa = (s.whatsapp_number ?? "").replace(/[^\d]/g, "");

  // Who we are, for search engines (name, contact details, social pages).
  const org = {
    "@context": "https://schema.org", "@type": "RealEstateAgent", name: "Dose Investment",
    url: `${base}/${locale}`, ...(heroImg ? { image: heroImg.startsWith("/") ? base + heroImg : heroImg } : {}),
    ...(s.phone_number ? { telephone: s.phone_number } : {}), ...(s.email ? { email: s.email } : {}),
    ...(L(s, "address", locale) ? { address: L(s, "address", locale) } : {}),
    ...(s.office_lat && s.office_lng ? { geo: { "@type": "GeoCoordinates", latitude: s.office_lat, longitude: s.office_lng } } : {}),
    areaServed: "EG",
    sameAs: [s.facebook_url, s.instagram_url, s.linkedin_url, s.youtube_url].filter(Boolean),
  };

  const [title, accent] = L(s, "hero_title", locale) ? splitTitle(L(s, "hero_title", locale)) : [t.hTitle, t.hAccent];
  const kicker = L(s, "hero_kicker", locale) || t.hKicker;
  const sub = L(s, "hero_subtitle", locale) || t.hSub;

  const areaBySlug = new Map(areas.map((a) => [a.slug as string, a]));
  const panels = DESTINATIONS.map((d, i) => ({
    key: d.key, href: `${p}/projects?area=${destinationParam(d)}`, name: d[locale], num: nn(i + 1, locale),
    info: locale === "ar" ? d.infoAr : d.infoEn,
    img: mediaUrl(d.areas.map((a) => areaBySlug.get(a)?.image_url).find(Boolean)),
  }));

  // The numbers row: years and families come from Site settings; projects and developers are counted.
  const stats = [
    { v: digits(s.stat1_value, locale), l: L(s, "stat1_label", locale) },
    { v: counts.projects ? fmtNum(counts.projects, locale) : "", l: t.nProjectsCompared },
    { v: counts.developers ? fmtNum(counts.developers, locale) : "", l: t.nDevelopersDb },
    { v: digits(s.stat4_value, locale), l: L(s, "stat4_label", locale) },
  ].filter((x) => x.v && x.l);

  const partners = spot.map((d, i) => {
    const names = (d.projects as Row[]).map((x) => L(x, "name", locale)).filter(Boolean);
    const where = [...new Set((d.projects as Row[]).map((x) => L(x.area, "name", locale)).filter(Boolean))];
    return {
      key: d.id as string, href: `${p}/developers/${d.slug}`, name: L(d, "name", locale), num: nn(i + 1, locale),
      logo: mediaUrl(d.logo_url), dark: !!d.logo_on_dark, projects: names.slice(0, 4).join(" · "), where: where.slice(0, 3).join(" · "),
    };
  });
  // Logo wall: developers with a logo first, then the rest, two rows of up to ten.
  const wall = [...allDevs].sort((a, b) => Number(!!b.logo_url) - Number(!!a.logo_url)).slice(0, 20);
  const rows = [wall.slice(0, 10), wall.slice(10, 20)].filter((r) => r.length);

  return (
    <>
      <JsonLd data={org} />

      <section className="h-hero">
        <div className="h-hero-bg">{heroImg && <img src={heroImg} alt="" width={1920} height={1080} fetchPriority="high" decoding="async" />}</div>
        <div className="h-hero-in">
          <span className="h-line" aria-hidden="true" />
          <p className="h-kicker">{kicker}</p>
          <h1>{title}{accent && <><br /><em>{accent}</em></>}</h1>
          <p className="h-sub">{sub}</p>
        </div>
      </section>

      <div className="on-light h-light">
        <form className="h-search" role="search" aria-label={t.findProject} action={`${p}/projects`}>
          <label><span>{t.area}</span>
            <select name="area" defaultValue="">
              <option value="">{t.anyArea}</option>
              {DESTINATIONS.map((d) => <option key={d.key} value={destinationParam(d)}>{d[locale]}</option>)}
            </select>
          </label>
          <label><span>{t.propertyType}</span>
            <select name="type" defaultValue="">{TYPES.map((x) => <option key={x.v} value={x.v}>{x[locale]}</option>)}</select>
          </label>
          <label><span>{t.budgetLabel}</span>
            <select name="budget" defaultValue="">{BUDGETS.map((b) => <option key={b.v} value={b.v}>{b[locale]}</option>)}</select>
          </label>
          <button type="submit" className="btn btn--dark h-search-btn">
            {t.search}
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          </button>
        </form>

        <section className="wrap h-dest" aria-labelledby="dest" data-reveal>
          <div className="h-head">
            <div>
              <p className="kicker">{t.destKicker}</p>
              <h2 id="dest" className="h-h2">{t.destTitle} <em>{t.destAccent}</em></h2>
            </div>
            <div className="h-head-side">
              <p className="h-hint">{t.destHint}</p>
              <Link className="lk-line" href={`${p}/map`}>{t.mapHomeLink} <span className="arr" aria-hidden="true">→</span></Link>
            </div>
          </div>
          <Destinations panels={panels} explore={t.explore} />
        </section>

        {stats.length > 0 && (
          <section className="wrap h-trust" aria-label={t.numbersLabel} data-reveal>
            {stats.map((x, i) => <div key={i}><span className="num">{x.v}</span><span>{x.l}</span></div>)}
          </section>
        )}
      </div>

      <section className="h-why" aria-labelledby="why" data-reveal>
        <div className="wrap">
          <div className="h-why-top">
            <div>
              <p className="kicker">{nn(1, locale)} — {t.whyKicker}</p>
              <h2 id="why" className="h-h2 h-h2--xl">{t.whyTitle}<br /><em>{t.whyAccent}</em></h2>
            </div>
            <blockquote className="h-quote">
              <p>{locale === "ar" ? `«${t.whyQuote}»` : `“${t.whyQuote}”`}</p>
              <span>{t.whyQuoteBy}</span>
            </blockquote>
          </div>
          <div className="h-why-cards">
            <div><svg aria-hidden="true" width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.2"><rect x="4" y="8" width="14" height="24" /><rect x="22" y="8" width="14" height="24" /></svg><h3>{t.why1t}</h3><p>{t.why1b}</p></div>
            <div><svg aria-hidden="true" width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.2"><circle cx="20" cy="20" r="15" /><path d="M20 10v20M14 15h9a4 4 0 0 1 0 8h-6a4 4 0 0 0 0 8h9" /></svg><h3>{t.why2t}</h3><p>{t.why2b}</p></div>
            <div><svg aria-hidden="true" width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.2"><path d="M20 4l13 5v10c0 9-6 15-13 17C13 34 7 28 7 19V9z" /><path d="M14 20l4 4 8-8" /></svg><h3>{t.why3t}</h3><p>{t.why3b}</p></div>
          </div>
        </div>
      </section>

      {featured.rows.length > 0 && (
        <section className="on-light h-feat" aria-labelledby="feat" data-reveal>
          <div className="wrap">
            <div className="h-head">
              <div>
                <p className="kicker">{nn(2, locale)} — {t.featKicker}</p>
                <h2 id="feat" className="h-h2">{t.featTitle} <em>{t.featAccent}</em></h2>
              </div>
              <Link href={`${p}/projects`} className="lk-line">{fill(t.viewAllN, { n: fmtNum(counts.projects, locale) })} <span className="arr" aria-hidden="true">→</span></Link>
            </div>
            <div className="h-feat-grid">
              {featured.rows.map((pr) => <FeatureCard key={pr.id} p={pr} locale={locale} t={t} />)}
            </div>
          </div>
        </section>
      )}

      <section className="h-assist" aria-labelledby="assist" data-reveal>
        <div className="wrap as-grid">
          <div className="as-intro">
            <p className="kicker">{nn(3, locale)} — {t.asKicker}</p>
            <h2 id="assist" className="h-h2">{t.asTitle} <em>{t.asAccent}</em></h2>
            <p>{t.asBody}</p>
          </div>
          <Shortlist t={t} source={`${p}#assist`} turnstileKey={turnstile()?.siteKey}
            areas={DESTINATIONS.map((d) => d[locale])} budgets={BUDGETS.slice(1).map((b) => b[locale])}
            digits={[1, 2, 3].map((n) => digits(String(n), locale))} />
        </div>
      </section>

      {(partners.length > 0 || rows.length > 0) && (
        <section className="on-light h-partners" aria-labelledby="devs" data-reveal>
          <div className="wrap">
            <div className="h-partners-top">
              <div>
                <p className="kicker">{nn(4, locale)} — {t.pKicker}</p>
                <h2 id="devs" className="h-h2 h-h2--lg">{t.pTitle} <em>{t.pAccent}</em></h2>
                <p className="h-body">{t.pBody}</p>
              </div>
              <div className="h-pstats">
                <div><span className="num">{fmtNum(counts.developers, locale)}</span><span>{t.nDevelopersDb}</span></div>
                <div><span className="num">{fmtNum(counts.projects, locale)}</span><span>{t.pProjects}</span></div>
                <div><span className="num">{fmtNum(DESTINATIONS.length, locale)}</span><span>{t.pDestinations}</span></div>
              </div>
            </div>
            <Spotlight items={partners} t={{ partner: t.pPartner, onDose: t.pOnDose, viewProjects: t.pViewProjects }} />
          </div>
          {rows.length > 0 && (
            <div className="h-wall">
              {rows.map((r, i) => (
                <div key={i} className="h-wall-row">
                  <div className={`h-wall-track${i ? " slow" : ""}`}>
                    {[...r, ...r].map((d, j) => (
                      <Link key={`${d.id}-${j}`} href={`${p}/developers/${d.slug}`} className={`pcard${d.logo_url && d.logo_on_dark ? " dark" : ""}`}
                        aria-hidden={j >= r.length || undefined} tabIndex={j >= r.length ? -1 : undefined}>
                        {d.logo_url ? <img src={mediaUrl(d.logo_url)!} alt={L(d, "name", locale)} loading="lazy" /> : <b>{L(d, "name", locale)}</b>}
                        <span>{fmtNum(d.project_count, locale)} {t.projectsCount}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
              <div className="h-wall-all">
                <Link href={`${p}/developers`} className="btn btn--dark btn--lg">{fill(t.pAllN, { n: fmtNum(counts.developers, locale) })} <span className="arr" aria-hidden="true">→</span></Link>
              </div>
            </div>
          )}
        </section>
      )}

      <section className="h-cta" aria-labelledby="cta" data-reveal>
        <div className="wrap">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/dose-logo-gold.svg" alt="" width={87} height={34} />
          <h2 id="cta" className="h-h2 h-h2--lg">{t.ctaPriceTitle} <em>{t.ctaPriceAccent}</em></h2>
          <p>{t.ctaPriceBody}</p>
          <div className="h-cta-btns">
            {wa && <a className="btn btn--primary btn--lg" href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={18} />{t.whatsappUs}</a>}
            {s.phone_number && <a className="btn btn-outline btn--lg" href={telHref(s.phone_number)}><PhoneIcon size={18} />{t.callNow}</a>}
            <Link className="btn btn-outline btn--lg" href={`${p}/contact`} data-book="">
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><rect x="3" y="5" width="18" height="16" rx="1" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
              {t.bookCall}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
