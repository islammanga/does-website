import Link from "next/link";
import { dict, fmtNum, L, type Locale } from "@/lib/i18n";
import { getAreas, getDevelopers, getProjects, getSettings, mediaUrl } from "@/lib/data";
import { ProjectCard } from "@/components/site/ProjectCard";

export default async function Home({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const t = dict(locale);
  const p = `/${locale}`;
  const [s, areas, devs, featured] = await Promise.all([
    getSettings(), getAreas(true), getDevelopers(true), getProjects({ featured: true, perPage: 4 }),
  ]);
  const heroImg = mediaUrl(s.hero_image_url);
  const aboutImg = mediaUrl(s.about_image_url);
  const stats = [1, 2, 3].map((i) => ({ v: s[`stat${i}_value`], l: L(s, `stat${i}_label`, locale) })).filter((x) => x.v);

  return (
    <>
      <section className="hero">
        <div className="hero-bg photo">{heroImg && <img src={heroImg} alt="" />}</div>
        <div className="hero-in wrap">
          <div className="kicker">{L(s, "hero_kicker", locale)}</div>
          <h1>{L(s, "hero_title", locale)}</h1>
          {L(s, "hero_subtitle", locale) ? <p>{L(s, "hero_subtitle", locale)}</p> : <div style={{ height: 40 }} />}
          <form className="searchbar" action={`${p}/projects`}>
            <label><span className="label">{t.area}</span>
              <select name="area"><option value="">{t.anyArea}</option>{areas.map((a) => <option key={a.id} value={a.slug}>{L(a, "name", locale)}</option>)}</select>
            </label>
            <label><span className="label">{t.developer}</span>
              <select name="developer"><option value="">{t.anyDeveloper}</option>{devs.map((d) => <option key={d.id} value={d.slug}>{L(d, "name", locale)}</option>)}</select>
            </label>
            <label><span className="label">{t.status_new_launch} / {t.status_ready}</span>
              <select name="status"><option value="all">{t.all}</option><option value="new_launch">{t.status_new_launch}</option><option value="under_construction">{t.status_under_construction}</option><option value="ready">{t.status_ready}</option></select>
            </label>
            <button className="btn btn-dark" type="submit">{t.search}</button>
          </form>
        </div>
      </section>

      {areas.length > 0 && (
        <section className="strip">
          <div className="wrap">
            <span className="label">{t.browseByArea}</span>
            {areas.map((a) => <Link key={a.id} href={`${p}/projects?area=${a.slug}`}>{L(a, "name", locale)}</Link>)}
            <Link href={`${p}/projects`} style={{ color: "var(--gold)" }}>{t.allAreas} →</Link>
          </div>
        </section>
      )}

      <section className="wrap section" id="projects">
        <div className="section-head">
          <div><div className="kicker">01 — {t.featuredProjects}</div><h2>{t.selectedThisSeason}</h2></div>
          <Link href={`${p}/projects`} className="link-line">{t.viewAllProjects}</Link>
        </div>
        {featured.rows.length ? (
          <div className="cards cards-featured">
            {featured.rows.map((pr) => <ProjectCard key={pr.id} p={pr} locale={locale} t={t} compact />)}
          </div>
        ) : <p className="empty">{t.noProjects}</p>}
      </section>

      <section className="band-light">
        <div className="wrap split" style={{ paddingBlock: 104, alignItems: "flex-start" }}>
          <div style={{ flex: "1 1 320px" }}>
            <div className="kicker">02 — {t.devsKicker}</div>
            <h2 style={{ fontSize: 52, marginBottom: 20 }}>{t.devsTitle}</h2>
            <p style={{ margin: "0 0 32px", maxWidth: 380 }}>{t.devsBody}</p>
            <Link href={`${p}/developers`} className="btn btn-dark">{t.allDevelopers}</Link>
          </div>
          <div className="dev-grid" style={{ flex: "2 1 560px" }}>
            {devs.map((d) => (
              <Link key={d.id} href={`${p}/developers/${d.slug}`} className="row-link">
                <span><strong>{L(d, "name", locale)}</strong><span className="sub">{fmtNum(d.project_count, locale)} {t.projectsCount}</span></span>
                <span className="arrow" style={{ color: "var(--gold-dark)", fontSize: 18 }}>→</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="wrap split" style={{ paddingBlock: 112 }} id="about">
        <div className="photo" style={{ aspectRatio: "5 / 4" }}>{aboutImg && <img src={aboutImg} alt="" />}</div>
        <div>
          <div className="kicker">03 — {t.aboutKicker}</div>
          <h2 style={{ fontSize: 48, marginBottom: 24 }}>{L(s, "about_title", locale)}</h2>
          {L(s, "about_body", locale) && <p className="muted" style={{ margin: "0 0 32px", whiteSpace: "pre-line" }}>{L(s, "about_body", locale)}</p>}
          {stats.length > 0 && (
            <div className="stats">{stats.map((x, i) => <div key={i}><b>{x.v}</b><span>{x.l}</span></div>)}</div>
          )}
        </div>
      </section>

      <section style={{ borderBlock: "1px solid var(--line)" }}>
        <div className="wrap" style={{ paddingBlock: 88, display: "flex", flexWrap: "wrap", gap: 32, justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ fontSize: 56, maxWidth: 680 }}>{t.ctaTitle} <span style={{ color: "var(--gold)" }}>{t.ctaAsk}</span></h2>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
            <Link href={`${p}/contact`} className="btn btn-gold">{t.bookCall}</Link>
            <Link href={`${p}/contact`} className="btn btn-ghost">{t.sendMessage}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
