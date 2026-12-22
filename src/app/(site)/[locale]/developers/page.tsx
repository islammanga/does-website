// AWAITING DESIGN — built with the existing visual language (Projects page pattern).
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import type { Metadata } from "next";
import { dict, fmtNum, L, type Locale } from "@/lib/i18n";
import { getDevelopersPage, mediaUrl } from "@/lib/data";
import { Pager } from "@/components/site/Pager";

const PER_PAGE = 12;

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const t = dict((await params).locale);
  return pageMeta({ locale: (await params).locale, path: "/developers", title: t.developers, description: t.devsBody });
}

export default async function DevelopersPage({ params, searchParams }: {
  params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { locale } = await params;
  const sp = await searchParams;
  const t = dict(locale);
  const p = `/${locale}`;
  const q = (sp.q ?? "").trim();
  const page = Math.max(1, Number(sp.page) || 1);
  const { rows, total } = await getDevelopersPage({ q, page, perPage: PER_PAGE });
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const href = (n: number) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (n > 1) u.set("page", String(n));
    const s = u.toString();
    return `${p}/developers${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <section className="wrap page-head">
        <div>
          <div className="crumbs"><Link href={p}>{t.home}</Link><span>/</span><b>{t.developers}</b></div>
          <h1>{t.developers}</h1>
        </div>
        <p className="muted">{t.devsBody}</p>
      </section>

      <section className="filters">
        <form key={JSON.stringify(sp)} className="wrap" action={`${p}/developers`} role="search">
          <label><span className="label">{t.search}</span><input type="search" name="q" defaultValue={q} placeholder={t.searchDevelopers} /></label>
          <button type="submit" className="btn btn-gold">{t.search}</button>
        </form>
      </section>

      <section className="wrap toolbar">
        <span className="label">{t.devsKicker}</span>
        <span style={{ fontSize: 14, color: "var(--on-dark-faint)" }}>{t.showing} {fmtNum(rows.length, locale)} {t.of} {fmtNum(total, locale)}</span>
      </section>

      <section className="wrap" style={{ paddingTop: 32 }}>
        {rows.length ? (
          <div className="dev-cards">
            {rows.map((d) => {
              const logo = mediaUrl(d.logo_url);
              return (
                <Link key={d.id} href={`${p}/developers/${d.slug}`} className="dev-tile">
                  <div className="logo-box">{logo ? <img src={logo} alt="" loading="lazy" /> : <span>{L(d, "name", locale)}</span>}</div>
                  <div className="card-body">
                    <div className="card-meta num">{fmtNum(d.project_count, locale)} {t.projectsCount}</div>
                    <div className="card-title">{L(d, "name", locale)}</div>
                    {L(d, "description", locale) && <p className="muted clamp-2">{L(d, "description", locale)}</p>}
                    <span className="arrow" aria-hidden="true">→</span>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : <p className="empty">{t.noDevelopers}</p>}
      </section>

      <Pager page={page} pages={pages} href={href} t={t} />

      <section className="wrap" style={{ marginTop: 96 }}>
        <div className="locked cta-box">
          <div><h2>{t.cantFind}</h2><p className="muted">{t.cantFindBody}</p></div>
          <Link href={`${p}/contact`} className="btn btn-gold">{t.talkToAdvisor}</Link>
        </div>
      </section>
    </>
  );
}
