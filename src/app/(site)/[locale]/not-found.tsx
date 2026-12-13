"use client";
// Branded 404 for the public site, in the visitor's language.
import Link from "next/link";
import { useParams } from "next/navigation";
import { dict, isLocale, DEFAULT_LOCALE } from "@/lib/i18n";

export default function NotFound() {
  const raw = String(useParams()?.locale ?? "");
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const t = dict(locale);
  return (
    <section className="wrap status-page">
      <div className="kicker num">404</div>
      <h1>{t.notFoundTitle}</h1>
      <p className="muted">{t.notFoundBody}</p>
      <div className="status-actions">
        <Link href={`/${locale}`} className="btn btn-gold">{t.backHome}</Link>
        <Link href={`/${locale}/projects`} className="btn btn-ghost">{t.browseProjects}</Link>
      </div>
    </section>
  );
}
