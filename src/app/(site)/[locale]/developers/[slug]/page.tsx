// Developer (design/source/Developer.dc.html): dark heading with numbers, track record, projects, consultation.
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { dict, fill, fmtNum, formatPrice, L, type Locale } from "@/lib/i18n";
import { crumbs, JsonLd, origin, pageMeta } from "@/lib/seo";
import { getDeveloper, getProjects, getSettings, mediaUrl, type Row } from "@/lib/data";
import { DESTINATIONS } from "@/lib/search-options";
import { projText } from "@/lib/counts";
import { WhatsAppIcon } from "@/components/site/Icons";

type Props = { params: Promise<{ locale: Locale; slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const d = await getDeveloper(slug);
  if (!d) return {};
  const name = L(d, "name", locale);
  const description = L(d, "description", locale) || fill(dict(locale).metaDev, { name });
  return pageMeta({ locale, path: `/developers/${slug}`, title: name, description, image: mediaUrl(d.logo_url) || undefined });
}

export default async function DeveloperPage({ params }: Props) {
  const { locale, slug } = await params;
  const dev = await getDeveloper(slug);
  if (!dev) notFound();
  const t = dict(locale);
  const p = `/${locale}`;
  const [{ rows: list }, s] = await Promise.all([getProjects({ developer: slug, perPage: 60 }), getSettings()]);
  // Delivered first, then the rest in the admin's order.
  const rows = [...list].sort((a: Row, b: Row) => Number(b.status === "ready") - Number(a.status === "ready"));
  const logo = mediaUrl(dev.logo_url);
  const slugs = new Set(rows.map((r: Row) => r.area?.slug).filter(Boolean));
  const dests = DESTINATIONS.filter((x) => x.areas.some((a) => slugs.has(a))).length || slugs.size;
  const ready = rows.filter((r: Row) => r.status === "ready").length;
  const name = L(dev, "name", locale);
  const words = name.split(" ");
  const wa = (s.whatsapp_number ?? "").replace(/[^\d]/g, "");
  const avail = [...rows].sort((a: Row, b: Row) => Number(!!b.is_featured) - Number(!!a.is_featured)).slice(0, 3);
  const chairman = L(dev, "chairman", locale) || dev.chairman;
  const stats: [string, string][] = [
    [fmtNum(rows.length, locale), t.statWithUs],
    [fmtNum(dests, locale), t.statDests],
    ...(dev.founded_year ? [[fmtNum(dev.founded_year, locale, { grouping: false }), t.statFounded] as [string, string]]
      : ready ? [[fmtNum(ready, locale), t.status_ready] as [string, string]] : []),
    ...(chairman ? [[String(chairman), t.statChairman] as [string, string]] : []),
  ];
  const description = L(dev, "description", locale);
  const base = await origin();
  const abs = (u: string) => (u.startsWith("/") ? base + u : u);
  const ld = [
    { "@context": "https://schema.org", "@type": "Organization", name: L(dev, "name", locale),
      url: `${base}${p}/developers/${slug}`, ...(logo ? { logo: abs(logo) } : {}), ...(description ? { description } : {}) },
    crumbs(base, [[t.home, p], [t.developers, `${p}/developers`], [L(dev, "name", locale), `${p}/developers/${slug}`]]),
  ];

  return (
    <>
      <JsonLd data={ld} />
      <section className="dd-hero">
        <div className="wrap">
          <nav className="dd-crumbs" aria-label="Breadcrumb">
            <Link href={`${p}/developers`}>{t.developers}</Link><span aria-hidden="true">/</span><b aria-current="page">{name}</b>
          </nav>
          <div className="dd-hero-in">
            <span className={`dd-logo${String(dev.logo_url ?? "").includes("-on-dark") ? " dark" : ""}`}>{logo ? <img src={logo} alt="" /> : <span>{name}</span>}</span>
            <div>
              <div className="dd-kick">
                <span className="kicker">{t.theDeveloper}</span>
                {dev.is_reviewed && <span className="dd-badge">✓ {t.reviewedBadge}</span>}
              </div>
              <h1 className="h-h2 h-h2--xl">{words.length > 1 ? <>{words.slice(0, -1).join(" ")} <em>{words.at(-1)}</em></> : name}</h1>
              {description && <p className="dd-about">{description}</p>}
              <dl className="dd-stats">
                {stats.map(([v, k]) => <div key={k}><dt className="label">{k}</dt><dd className="num">{v}</dd></div>)}
              </dl>
            </div>
          </div>
        </div>
      </section>

      {rows.length > 0 ? (
        <>
          <section className="on-light dd-track">
            <div className="wrap">
              <div className="h-head">
                <div>
                  <span className="kicker">{t.trackKicker}</span>
                  <h2 className="h-h2">{t.trackT1} <em>{t.trackT2}</em></h2>
                </div>
                <div className="dd-legend" aria-hidden="true"><span><i className="on" />{t.legendDone}</span><span><i />{t.status_under_construction}</span></div>
              </div>
              <ul className="dd-list">
                {rows.map((r: Row) => (
                  <li key={r.id} className={r.status === "ready" ? "done" : undefined}>
                    <Link href={`${p}/projects/${r.slug}`}>
                      <b>{L(r, "name", locale)}</b>
                      <span className="dd-where">{[r.district, L(r.area, "name", locale)].filter(Boolean).join(" · ")}</span>
                      <span className="dd-st">{r.status === "ready" ? t.deliveredReady : t[`status_${r.status}` as keyof typeof t]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="on-light dd-avail">
            <div className="wrap">
              <div className="h-head">
                <h2 className="h-h2">{t.availT1} <em>{t.availT2}</em></h2>
                {rows.length > avail.length && <Link className="lk-line" href={`${p}/projects?developer=${dev.slug}`}>{fill(t.allNProjects, { n: projText(rows.length, locale) })} <span className="arr" aria-hidden="true">→</span></Link>}
              </div>
              <div className="dd-cards">
                {avail.map((r: Row, i: number) => {
                  const img = mediaUrl(r.cover_image_url);
                  return (
                    <Link key={r.id} href={`${p}/projects/${r.slug}`} className="dd-card" style={{ ["--i" as string]: i } as React.CSSProperties}>
                      {img && <img src={img} alt="" loading="lazy" />}
                      <span className="dd-card-shade" aria-hidden="true" />
                      <span className="pc-tag">{t[`status_${r.status}` as keyof typeof t]}</span>
                      <span className="dd-card-body">
                        <span className="dd-card-where">{[r.district, L(r.area, "name", locale)].filter(Boolean).join(" · ")}</span>
                        <b>{L(r, "name", locale)}</b>
                        <span className="dd-card-foot">
                          <span className="label">{r.price_from ? t.fromLabel : t.priceLabel}</span>
                          <span className="num">{r.price_from ? formatPrice(r.price_from, locale) : t.onRequest}</span>
                        </span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>
        </>
      ) : (
        <section className="on-light dd-track"><div className="wrap"><p className="pl-empty">{t.noDeveloperProjects}</p></div></section>
      )}

      <section className="dv-cta">
        <div className="wrap dv-cta-in">
          <div>
            <span className="kicker">{t.consultKicker}</span>
            <h2 className="h-h2">{fill(t.devCtaQ, { d: name })}<br /><em>{t.devCtaA}</em></h2>
          </div>
          <div className="dv-cta-btns">
            <Link href={`${p}/contact`} className="btn btn--primary btn--lg" data-book="">{t.bookCallFree}</Link>
            {wa && <a href={`https://wa.me/${wa}?text=${encodeURIComponent(name)}`} className="btn btn-outline btn--lg" target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={16} />{t.whatsappUs}</a>}
          </div>
        </div>
      </section>
    </>
  );
}
