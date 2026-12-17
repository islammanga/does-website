// AWAITING DESIGN — built with the existing visual language (project page header + Projects grid).
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { dict, fill, fmtNum, L, type Locale } from "@/lib/i18n";
import { crumbs, JsonLd, origin, pageMeta } from "@/lib/seo";
import { getDeveloper, getProjects, mediaUrl, type Row } from "@/lib/data";
import { ProjectCard } from "@/components/site/ProjectCard";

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
  const { rows } = await getProjects({ developer: slug, perPage: 60 });
  const logo = mediaUrl(dev.logo_url);
  const areas = new Set(rows.map((r: Row) => r.area?.slug).filter(Boolean));
  const ready = rows.filter((r: Row) => r.status === "ready").length;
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
      <section className="wrap" style={{ paddingBlock: "40px 0" }}>
        <div className="crumbs">
          <Link href={p}>{t.home}</Link><span>/</span><Link href={`${p}/developers`}>{t.developers}</Link><span>/</span><b>{L(dev, "name", locale)}</b>
        </div>
        <div className="dev-hero">
          <div className="logo-box">{logo ? <img src={logo} alt="" /> : <span>{L(dev, "name", locale)}</span>}</div>
          <div>
            <div className="kicker">{t.developer}</div>
            <h1>{L(dev, "name", locale)}</h1>
            {description && <p className="muted" style={{ whiteSpace: "pre-line" }}>{description}</p>}
          </div>
        </div>
        <div className="stats" style={{ marginTop: 48 }}>
          <div><b className="num">{fmtNum(rows.length, locale)}</b><span>{t.projects}</span></div>
          <div><b className="num">{fmtNum(areas.size, locale)}</b><span>{t.areas}</span></div>
          <div><b className="num">{fmtNum(ready, locale)}</b><span>{t.status_ready}</span></div>
        </div>
      </section>

      <section className="wrap section" style={{ paddingTop: 88 }}>
        <div className="section-head">
          <div><div className="kicker">{L(dev, "name", locale)}</div><h2>{t.developerProjects}</h2></div>
          <Link href={`${p}/projects?developer=${dev.slug}`} className="link-line">{t.viewAllProjects}</Link>
        </div>
        {rows.length ? (
          <div className="cards">{rows.map((pr) => <ProjectCard key={pr.id} p={pr} locale={locale} t={t} />)}</div>
        ) : <p className="empty">{t.noDeveloperProjects}</p>}
      </section>

      <section className="wrap">
        <div className="locked cta-box">
          <div><h2>{t.ctaTitle} <span style={{ color: "var(--gold)" }}>{t.ctaAsk}</span></h2><p className="muted">{t.cantFindBody}</p></div>
          <Link href={`${p}/contact`} className="btn btn-gold">{t.talkToAdvisor}</Link>
        </div>
      </section>
    </>
  );
}
