"use client";
// Branded error page for the public site. Shown when a page fails to load (e.g. the database is unreachable).
import Link from "next/link";
import { useEffect } from "react";
import { useParams } from "next/navigation";
import { dict, isLocale, DEFAULT_LOCALE } from "@/lib/i18n";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const raw = String(useParams()?.locale ?? "");
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const t = dict(locale);
  useEffect(() => { console.error(error); }, [error]);
  return (
    <section className="wrap status-page" role="alert">
      <div className="kicker">{error.digest ? `Ref ${error.digest}` : "Error"}</div>
      <h1>{t.errorTitle}</h1>
      <p className="muted">{t.errorBody}</p>
      <div className="status-actions">
        <button type="button" className="btn btn-gold" onClick={reset}>{t.tryAgain}</button>
        <Link href={`/${locale}/contact`} className="btn btn-ghost">{t.contact}</Link>
      </div>
    </section>
  );
}
