// About (design/source/About.dc.html). The owner's own words stay editable in Admin → Site settings
// (About page: title, intro, story, figures, values) and Admin → Team members; the design's fixed
// copy (steps, checklist, map) is in i18n.ts.
import Link from "next/link";
import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { digits, dict, fill, fmtNum, L, type Dict, type Locale } from "@/lib/i18n";
import { getCounts, getProjectIndex, getSettings, getTeam, mediaUrl, type Row } from "@/lib/data";
import { DESTINATIONS, destinationParam } from "@/lib/search-options";
import { AboutMap, type MapDest } from "@/components/site/about/AboutMap";
import { Checklist } from "@/components/site/about/Checklist";
import { WhatsAppIcon } from "@/components/site/Icons";

/** "Advice first. Listings second." → ["Advice first.", "Listings second."]: the second part is the accent. */
function splitTitle(text: string): [string, string] {
  const lines = text.split(/\n+/).map((x) => x.trim()).filter(Boolean);
  if (lines.length > 1) return [lines.slice(0, -1).join(" "), lines[lines.length - 1]];
  const m = text.match(/^(.+?[,،.!?؟])\s+(\S.*)$/);
  return m ? [m[1], m[2]] : [text, ""];
}

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const s = await getSettings();
  return pageMeta({ locale, path: "/about", title: dict(locale).about, description: L(s, "about_intro", locale) || L(s, "about_body", locale) || undefined,
    image: mediaUrl(s.about_image_url) || undefined });
}

const ICONS = ["◇", "◎", "⌂"];

export default async function AboutPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const t = dict(locale);
  const p = `/${locale}`;
  const [s, team, counts, index] = await Promise.all([getSettings(), getTeam(), getCounts(), getProjectIndex()]);
  const [title, accent] = splitTitle(L(s, "about_title", locale) || t.abKicker);
  const intro = L(s, "about_intro", locale);
  const story = L(s, "about_body", locale);
  const img = mediaUrl(s.about_image_url);
  const wa = (s.whatsapp_number ?? "").replace(/[^\d]/g, "");
  const n2 = (i: number) => digits(String(i).padStart(2, "0"), locale);

  // Years and families come from Site settings; projects and developers are counted.
  const stats = [
    { v: digits(s.stat1_value, locale), l: L(s, "stat1_label", locale) || t.abYears },
    { v: counts.projects ? fmtNum(counts.projects, locale) : "", l: t.nProjectsCompared },
    { v: counts.developers ? fmtNum(counts.developers, locale) : "", l: t.nDevelopersDb },
    { v: digits(s.stat4_value, locale), l: L(s, "stat4_label", locale) },
  ].filter((x) => x.v && x.l);

  // The three promises: the values written in Site settings, or the design's wording.
  const custom = [1, 2, 3].map((i) => ({ t: L(s, `value${i}_title`, locale), d: L(s, `value${i}_body`, locale) })).filter((v) => v.t);
  const promises = custom.length ? custom : [[t.pr1T, t.pr1D], [t.pr2T, t.pr2D], [t.pr3T, t.pr3D]].map(([a, b]) => ({ t: a, d: b }));
  const steps = [1, 2, 3, 4].map((i) => ({ t: t[`step${i}T` as keyof Dict], d: t[`step${i}D` as keyof Dict] }));
  const checks = [1, 2, 3, 4, 5, 6].map((i) => ({ q: t[`ck${i}Q` as keyof Dict], a: t[`ck${i}A` as keyof Dict] }));

  const dests: MapDest[] = DESTINATIONS.map((d) => {
    const name = locale === "ar" ? d.ar : d.en;
    return {
      key: d.key, name,
      kicker: locale === "ar" ? d.kickAr : d.kickEn,
      blurb: locale === "ar" ? d.blurbAr : d.blurbEn,
      href: `${p}/projects?area=${encodeURIComponent(destinationParam(d))}`,
      allLabel: fill(t.mapAll, { d: name }),
      projects: index.filter((x: Row) => (d.areas as readonly string[]).includes(x.area?.slug)).slice(0, 3)
        .map((x: Row) => ({ name: L(x, "name", locale), href: `${p}/projects/${x.slug}` })),
    };
  });

  return (
    <>
      <section className="ab-hero">
        <div className="wrap">
          <span className="kicker">{t.abKicker}</span>
          <h1 className="h-h2 h-h2--xl">{title}{accent && <><br /><em>{accent}</em></>}</h1>
          {intro && <p>{intro}</p>}
        </div>
      </section>

      <section className="on-light ab-why">
        <div className="wrap ab-why-in">
          <div>
            <span className="kicker">{t.abWhyKicker}</span>
            <h2 className="h-h2">{t.abWhyT1}<br /><em>{t.abWhyT2}</em></h2>
          </div>
          <div>
            <p className="ab-lead">{t.abLead}</p>
            {story && <p className="ab-story">{story}</p>}
          </div>
        </div>
        {img && <div className="wrap"><div className="ab-photo"><img src={img} alt="" loading="lazy" /></div></div>}
      </section>

      {stats.length > 0 && (
        <section className="on-light ab-stats" aria-label={t.numbersLabel}>
          <div className="wrap">
            {stats.map((x, i) => <div key={i}><b className="num">{x.v}</b><span>{x.l}</span></div>)}
          </div>
        </section>
      )}

      <section className="on-light ab-how">
        <div className="wrap">
          <div className="h-head">
            <div><span className="kicker">{t.howKicker}</span><h2 className="h-h2">{t.howT1} <em>{t.howT2}</em></h2></div>
            <p className="ab-sub">{t.howSub}</p>
          </div>
          <ol className="ab-steps">
            {steps.map((x, i) => (
              <li key={i}><span className="ab-step-n num" aria-hidden="true">{n2(i + 1)}</span><b>{x.t}</b><span>{x.d}</span></li>
            ))}
          </ol>
        </div>
      </section>

      <section className="ab-pr">
        <div className="wrap">
          <span className="kicker">{t.prKicker}</span>
          <h2 className="h-h2">{t.prT1} <em>{t.prT2}</em></h2>
          <div className="ab-pr-grid">
            {promises.map((x, i) => (
              <div key={i} className="ab-pr-card">
                <span className="ab-pr-ic" aria-hidden="true">{ICONS[i % 3]}</span>
                <b>{x.t}</b>
                {x.d && <p>{x.d}</p>}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="on-light ab-ck">
        <div className="wrap">
          <div className="h-head">
            <div><span className="kicker">{t.ckKicker}</span><h2 className="h-h2">{t.ckT1} <em>{t.ckT2}</em></h2></div>
            <p className="ab-sub">{t.ckSub}</p>
          </div>
          <Checklist items={checks} why={t.ckWhy} check={t.ckCheck} nums={checks.map((_, i) => n2(i + 1))} />
        </div>
      </section>

      <section className="on-light ab-map">
        <div className="wrap">
          <div className="h-head">
            <div><span className="kicker">{t.mapKicker}</span><h2 className="h-h2">{t.mapT1} <em>{t.mapT2}</em></h2></div>
            <p className="ab-sub">{t.mapSub}</p>
          </div>
          <AboutMap dests={dests}
            t={{ mapCover: t.mapCover, mapSea: t.mapSea, mapGulf: t.mapGulf, mapNile: t.mapNile, mapCairo: t.mapCairo, mapLabel: t.mapLabel, mapNone: t.destNone }} />
        </div>
      </section>

      {team.length > 0 && (
        <section className="on-light ab-team">
          <div className="wrap">
            <div className="h-head"><div><span className="kicker">{t.teamKicker}</span><h2 className="h-h2">{L(s, "team_title", locale)}</h2></div></div>
            <div className="ab-team-grid">
              {team.map((m) => {
                const photo = mediaUrl(m.photo_url);
                const name = L(m, "name", locale);
                return (
                  <figure key={m.id}>
                    <div className="ab-team-ph">{photo ? <img src={photo} alt={name} loading="lazy" /> : <span aria-hidden="true">{name.replace(/\[.*?\]\s*/, "").slice(0, 1)}</span>}</div>
                    <figcaption><b>{name}</b><span>{L(m, "role", locale)}</span></figcaption>
                  </figure>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <section className="dv-cta">
        <div className="wrap dv-cta-in">
          <div>
            <span className="kicker">{t.consultKicker}</span>
            <h2 className="h-h2">{t.abCtaT1} <em>{t.abCtaT2}</em></h2>
          </div>
          <div className="dv-cta-btns">
            <Link href={`${p}/contact`} className="btn btn--primary btn--lg" data-book="">{t.bookCallFree}</Link>
            {wa && <a href={`https://wa.me/${wa}`} className="btn btn-outline btn--lg" target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={16} />{t.whatsappUs}</a>}
          </div>
        </div>
      </section>
    </>
  );
}
