"use client";
// Branded 404 for the public site, in the visitor's language (design/source/NotFound.dc.html).
import Link from "next/link";
import { useParams } from "next/navigation";
import { dict, isLocale, DEFAULT_LOCALE } from "@/lib/i18n";
import { StatusPage } from "@/components/site/StatusPage";

export default function NotFound() {
  const raw = String(useParams()?.locale ?? "");
  const locale = isLocale(raw) ? raw : DEFAULT_LOCALE;
  const t = dict(locale);
  return (
    <StatusPage code="404" locale={locale} kicker={t.e404K} t1={t.e404T1} t2={t.e404T2} body={t.e404B}
      search={{ placeholder: t.e404Search }} destLabel={t.e404Dest}
      actions={<>
        <Link href={`/${locale}`} className="btn btn--primary btn--lg">{t.backHome}</Link>
        <Link href={`/${locale}/contact`} className="btn btn-outline btn--lg">{t.contactUs}</Link>
      </>} />
  );
}
