// AWAITING DESIGN — built with the existing visual language (Home page sections).
// Every content word is editable: Admin → Site settings (About page) and Admin → Team members.
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import type { Metadata } from "next";
import { dict, L, type Locale } from "@/lib/i18n";
import { getSettings, getTeam, mediaUrl } from "@/lib/data";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const s = await getSettings();
  return pageMeta({ locale, path: "/about", title: dict(locale).about, description: L(s, "about_intro", locale) || L(s, "about_body", locale) || undefined,
    image: mediaUrl(s.about_image_url) || undefined });
}

export default async function AboutPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const t = dict(locale);
  const p = `/${locale}`;
  const [s, team] = await Promise.all([getSettings(), getTeam()]);
  const img = mediaUrl(s.about_image_url);
  const stats = [1, 2, 3].map((i) => ({ v: s[`stat${i}_value`], l: L(s, `stat${i}_label`, locale) })).filter((x) => x.v);
  const values = [1, 2, 3]
    .map((i) => ({ title: L(s, `value${i}_title`, locale), body: L(s, `value${i}_body`, locale) }))
    .filter((v) => v.title || v.body);
  const intro = L(s, "about_intro", locale);
  const body = L(s, "about_body", locale);
  let n = 0;
  const num = () => String(++n).padStart(2, "0");

  return (
    <>
      <section className="wrap" style={{ paddingBlock: "56px 0" }}>
        <div className="crumbs"><Link href={p}>{t.home}</Link><span>/</span><b>{t.about}</b></div>
        <div className="kicker">{t.aboutKicker}</div>
        <h1 style={{ fontSize: "clamp(44px, 6vw, 84px)", maxWidth: 900, lineHeight: 1.02 }}>{L(s, "about_title", locale)}</h1>
        {intro && <p className="lead">{intro}</p>}
      </section>

      {(body || img || stats.length > 0) && (
        <section className="wrap split" style={{ paddingBlock: 104 }}>
          <div className="photo" style={{ aspectRatio: "5 / 4" }}>{img && <img src={img} alt="" />}</div>
          <div>
            <div className="kicker">{num()} — {t.ourStory}</div>
            {body && <p className="muted" style={{ margin: "0 0 32px", whiteSpace: "pre-line", fontSize: 17 }}>{body}</p>}
            {stats.length > 0 && <div className="stats">{stats.map((x, i) => <div key={i}><b className="num">{x.v}</b><span>{x.l}</span></div>)}</div>}
          </div>
        </section>
      )}

      {values.length > 0 && (
        <section className="band-light">
          <div className="wrap" style={{ paddingBlock: 104 }}>
            <div className="kicker">{num()} — {t.valuesKicker}</div>
            <h2 style={{ fontSize: 52, marginBottom: 48 }}>{L(s, "values_title", locale)}</h2>
            <div className="values">
              {values.map((v, i) => (
                <div key={i}>
                  <span className="num">{String(i + 1).padStart(2, "0")}</span>
                  <h3>{v.title}</h3>
                  <p>{v.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {team.length > 0 && (
        <section className="wrap section">
          <div className="section-head">
            <div><div className="kicker">{num()} — {t.teamKicker}</div><h2>{L(s, "team_title", locale)}</h2></div>
          </div>
          <div className="team">
            {team.map((m) => {
              const photo = mediaUrl(m.photo_url);
              const name = L(m, "name", locale);
              return (
                <figure key={m.id}>
                  <div className="photo">{photo ? <img src={photo} alt={name} loading="lazy" /> : <span aria-hidden="true">{name.replace(/\[.*?\]\s*/, "").slice(0, 1)}</span>}</div>
                  <figcaption><b>{name}</b><span>{L(m, "role", locale)}</span></figcaption>
                </figure>
              );
            })}
          </div>
        </section>
      )}

      <section style={{ borderBlock: "1px solid var(--line-dark)" }}>
        <div className="wrap cta-row">
          <h2>{t.ctaTitle} <span style={{ color: "var(--gold)" }}>{t.ctaAsk}</span></h2>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
            <Link href={`${p}/contact`} className="btn btn-gold" data-book="">{t.bookCall}</Link>
            <Link href={`${p}/projects`} className="btn btn-ghost">{t.browseProjects}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
