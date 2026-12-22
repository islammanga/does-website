"use client";
// Branded error page for the public site (design/source/ServerError.dc.html). Shown when a page
// fails to load, e.g. the database is unreachable.
import Link from "next/link";
import { useEffect } from "react";
import { useParams } from "next/navigation";
import { dict, isLocale, DEFAULT_LOCALE } from "@/lib/i18n";
import { StatusPage } from "@/components/site/StatusPage";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const raw = String(useParams()?.locale ?? "");
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const t = dict(locale);
  useEffect(() => { console.error(error); }, [error]);
  return (
    <StatusPage code="500" locale={locale} alert kicker={error.digest ? `${t.e500K} · ${error.digest}` : t.e500K}
      t1={t.e500T1} t2={t.e500T2} body={t.e500B} destLabel={t.e500Dest}
      actions={<>
        <button type="button" className="btn btn--primary btn--lg" onClick={reset}>{t.tryAgain}</button>
        <Link href={`/${locale}/contact`} className="btn btn-outline btn--lg">{t.contactUs}</Link>
      </>} />
  );
}
