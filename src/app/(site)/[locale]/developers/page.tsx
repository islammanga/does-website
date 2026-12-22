// Developers (design/source/Developers.dc.html): dark heading with search, our picks, then every
// developer on a light page, by destination and first letter.
import Link from "next/link";
import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { digits, dict, fill, fmtNum, L, type Dict, type Locale } from "@/lib/i18n";
import { getDevDirectory, mediaUrl, type Row } from "@/lib/data";
import { DESTINATIONS } from "@/lib/search-options";
import { devsText, projText } from "@/lib/counts";

const STEP = 24;
const EN_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const AR_LETTERS = "ابتثجحخدذرزسشصضطظعغفقكلمنهوي".split("");

const firstLetter = (name: string) => (name.trim()[0] ?? "").toUpperCase().replace(/[أإآ]/, "ا");
const inDest = (d: Row, x: (typeof DESTINATIONS)[number]) => (d.area_slugs as string[]).some((s) => (x.areas as readonly string[]).includes(s));
const destNames = (d: Row, locale: Locale) => DESTINATIONS.filter((x) => inDest(d, x)).map((x) => (locale === "ar" ? x.ar : x.en)).join(" · ");

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = dict(locale);
  return pageMeta({ locale, path: "/developers", title: t.developers, description: t.devsBody });
}

function Logo({ d, locale }: { d: Row; locale: Locale }) {
  const logo = mediaUrl(d.logo_url);
  return (
    <span className={`dv-logo${String(d.logo_url ?? "").includes("-on-dark") ? " dark" : ""}`}>
      {logo ? <img src={logo} alt="" loading="lazy" /> : <span>{L(d, "name", locale)}</span>}
    </span>
  );
}

function Card({ d, locale, t }: { d: Row; locale: Locale; t: Dict }) {
  const where = destNames(d, locale);
  return (
    <Link href={`/${locale}/developers/${d.slug}`} className="dv-card">
      <span className="dv-card-top">
        <Logo d={d} locale={locale} />
        <b>{L(d, "name", locale)}</b>
        {where && <span className="dv-where">{where}</span>}
      </span>
      <span className="dv-card-foot">
        <span className="num">{projText(d.project_count, locale)}</span>
        <span>{t.projWord} <span className="arr" aria-hidden="true">→</span></span>
      </span>
    </Link>
  );
}

export default async function DevelopersPage({ params, searchParams }: {
  params: Promise<{ locale: Locale }>; searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { locale } = await params;
  const sp = await searchParams;
  const t = dict(locale);
  const p = `/${locale}`;
  const all = await getDevDirectory();
  const q = (sp.q ?? "").trim().slice(0, 80);
  const dest = DESTINATIONS.find((x) => x.key === sp.dest);
  const letter = (sp.letter ?? "").slice(0, 2);
  const more = Math.min(20, Math.max(1, Number(sp.more) || 1));

  // Search matches a developer's name or any of its project names, in either language.
  const ql = q.toLowerCase();
  const matchQ = (d: Row) => !ql || [d.name_en, d.name_ar, ...(d.projects as Row[]).flatMap((x) => [x.name_en, x.name_ar])]
    .some((n) => String(n ?? "").toLowerCase().includes(ql));
  const base = all.filter(matchQ);
  const byDest = dest ? base.filter((d) => inDest(d, dest)) : base;
  const used = new Set(byDest.map((d) => firstLetter(L(d, "name", locale))));
  const rows = letter ? byDest.filter((d) => firstLetter(L(d, "name", locale)) === letter) : byDest;
  const shown = rows.slice(0, STEP * more);
  const picks = all.filter((d) => d.is_featured).slice(0, 3);
  const filtered = !!(q || dest || letter);

  const href = (o: { q?: string; dest?: string | null; letter?: string | null; more?: number }) => {
    const u = new URLSearchParams();
    const qq = o.q === undefined ? q : o.q;
    if (qq) u.set("q", qq);
    const dk = o.dest === undefined ? dest?.key : o.dest;
    if (dk) u.set("dest", dk);
    const lt = o.letter === undefined ? letter : o.letter;
    if (lt) u.set("letter", lt);
    if (o.more && o.more > 1) u.set("more", String(o.more));
    const s = u.toString();
    return `${p}/developers${s ? `?${s}` : ""}`;
  };
  const tabs = [{ key: null as string | null, label: t.all, n: base.length },
    ...DESTINATIONS.map((x) => ({ key: x.key as string | null, label: locale === "ar" ? x.ar : x.en, n: base.filter((d) => inDest(d, x)).length }))];

  return (
    <>
      <section className="dv-hero">
        <div className="wrap dv-hero-in">
          <div>
            <span className="kicker">{t.devKicker}</span>
            <h1 className="h-h2 h-h2--xl">{t.devT1} <em>{t.devT2}</em></h1>
            <p>{fill(t.devSub, { n: devsText(all.length, locale) })}</p>
          </div>
          <form className="dv-search" action={`${p}/developers`} role="search">
            {dest && <input type="hidden" name="dest" value={dest.key} />}
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input type="search" name="q" defaultValue={q} placeholder={t.devSearch} aria-label={t.devSearch} />
          </form>
        </div>
      </section>

      {!filtered && picks.length > 0 && (
        <section className="dv-picks">
          <div className="wrap">
            <div className="h-head">
              <h2 className="h-h2">{t.picksT1} <em>{t.picksT2}</em></h2>
              <span className="label">{t.picksBy}</span>
            </div>
            <div className="dv-picks-grid">
              {picks.map((d, i) => (
                <Link key={d.id} href={`${p}/developers/${d.slug}`} className="dv-pick">
                  <span className="dv-pick-top"><Logo d={d} locale={locale} /><i className="num" aria-hidden="true">{digits(`0${i + 1}`, locale)}</i></span>
                  <b>{L(d, "name", locale)}</b>
                  <span className="dv-where">{destNames(d, locale)}</span>
                  <span className="dv-pick-foot"><span className="num">{projText(d.project_count, locale)}</span><span>{t.viewWord} <span className="arr" aria-hidden="true">→</span></span></span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="on-light dv-list">
        <div className="dv-bar">
          <div className="wrap">
            <nav className="dv-tabs" aria-label={t.destTabs}>
              {tabs.map((x) => (
                <Link key={x.key ?? "all"} href={href({ dest: x.key, letter: null })} aria-current={(dest?.key ?? null) === x.key ? "true" : undefined} scroll={false}>
                  {x.label} <span className="num">{fmtNum(x.n, locale)}</span>
                </Link>
              ))}
            </nav>
            <nav className="dv-letters" aria-label={t.letterFilter}>
              {/* In Arabic, developers with only an English name are listed under their Latin letter, after the Arabic ones. */}
              {(locale === "ar" ? [...AR_LETTERS, ...EN_LETTERS.filter((c) => used.has(c))] : EN_LETTERS).map((ch) => used.has(ch)
                ? <Link key={ch} href={href({ letter: letter === ch ? null : ch })} aria-current={letter === ch ? "true" : undefined} scroll={false}>{ch}</Link>
                : <span key={ch} aria-hidden="true">{ch}</span>)}
            </nav>
          </div>
        </div>

        <div className="wrap dv-body">
          <div className="dv-count">
            <b className="num">{devsText(rows.length, locale)}</b>
            {q && <Link href={href({ q: "" })} className="chip" aria-label={`${t.removeFilter}: ${q}`}>{fill(t.searchFor, { q })} <span aria-hidden="true">×</span></Link>}
          </div>
          {shown.length ? (
            <div className="dv-grid">{shown.map((d) => <Card key={d.id} d={d} locale={locale} t={t} />)}</div>
          ) : <p className="pl-empty">{t.noDevelopers}</p>}
          {rows.length > shown.length && (
            <div className="pl-more">
              <p className="num">{fill(t.showingOf, { a: fmtNum(shown.length, locale), b: fmtNum(rows.length, locale) })}</p>
              <Link href={href({ more: more + 1 })} className="btn btn--outline-dark" scroll={false}>{t.loadMoreDevs}</Link>
            </div>
          )}
        </div>
      </section>

      <section className="dv-cta">
        <div className="wrap dv-cta-in">
          <div>
            <span className="kicker">{t.devCtaKicker}</span>
            <h2 className="h-h2">{t.devCtaT1}<br /><em>{t.devCtaT2}</em></h2>
          </div>
          <Link href={`${p}/contact`} className="btn btn--primary btn--lg" data-book="">{t.bookCallFree}</Link>
        </div>
      </section>
    </>
  );
}
