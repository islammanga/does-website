// 404 and error pages (design/source/NotFound.dc.html, ServerError.dc.html): a drawn master plan
// behind an outlined number, the message, the way out and the five destinations.
import Link from "next/link";
import { digits, type Locale } from "@/lib/i18n";
import { DESTINATIONS, destinationParam } from "@/lib/search-options";

export function StatusPage({ code, locale, kicker, t1, t2, body, search, actions, destLabel, alert }: {
  code: string; locale: Locale; kicker: string; t1: string; t2: string; body: string;
  search?: { placeholder: string }; actions: React.ReactNode; destLabel: string; alert?: boolean;
}) {
  const p = `/${locale}`;
  return (
    <section className="st-page" role={alert ? "alert" : undefined}>
      <div className="st-plan" aria-hidden="true">{Array.from({ length: 24 }, (_, i) => <i key={i} />)}</div>
      <div className="wrap st-in">
        <span className="kicker st-k"><i aria-hidden="true" />{kicker}</span>
        <b className="st-code" aria-hidden="true">{digits(code, locale)}</b>
        <h1 className="h-h2 h-h2--xl">{t1} <em>{t2}</em></h1>
        <p>{body}</p>
        {search && (
          <form className="dv-search st-search" action={`${p}/projects`} role="search">
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input type="search" name="q" placeholder={search.placeholder} aria-label={search.placeholder} />
          </form>
        )}
        <div className="st-actions">{actions}</div>
        <span className="label st-dl">{destLabel}</span>
        <nav className="st-dests" aria-label={destLabel}>
          {DESTINATIONS.map((d) => (
            <Link key={d.key} href={`${p}/projects?area=${encodeURIComponent(destinationParam(d))}`}>{locale === "ar" ? d.ar : d.en}</Link>
          ))}
        </nav>
      </div>
    </section>
  );
}
