import Link from "next/link";
import type { Metadata } from "next";
import { dict, L, type Locale } from "@/lib/i18n";
import { getSettings } from "@/lib/data";
import { LeadForm } from "@/components/site/LeadForm";

export const metadata: Metadata = { title: "Contact us" };

// Basic working version — replace the layout once this page is designed.
export default async function ContactPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const t = dict(locale);
  const s = await getSettings();
  return (
    <section className="wrap" style={{ paddingBlock: "56px 0" }}>
      <div className="crumbs"><Link href={`/${locale}`}>{t.home}</Link><span>/</span>{t.contact}</div>
      <div className="split" style={{ alignItems: "flex-start" }}>
        <div>
          <h1 style={{ fontSize: "clamp(44px, 5vw, 72px)", marginBottom: 16 }}>{t.contactTitle}</h1>
          <p className="muted" style={{ marginBottom: 32 }}>{t.contactBody}</p>
          <div className="facts" style={{ gridTemplateColumns: "1fr" }}>
            {s.phone_number && <div><span>{t.phone}</span><b dir="ltr" style={{ textAlign: "start" }}><a href={`tel:${s.phone_number}`}>{s.phone_number}</a></b></div>}
            {s.email && <div style={{ borderInlineStart: 0, borderTop: "1px solid var(--line)" }}><span>{t.email}</span><b><a href={`mailto:${s.email}`}>{s.email}</a></b></div>}
            {L(s, "address", locale) && <div style={{ borderInlineStart: 0, borderTop: "1px solid var(--line)" }}><span>{locale === "ar" ? "العنوان" : "Address"}</span><b style={{ fontSize: 16 }}>{L(s, "address", locale)}</b></div>}
          </div>
        </div>
        <div className="locked" style={{ borderColor: "var(--line)" }}>
          <LeadForm t={t} source={`/${locale}/contact`} withMessage />
        </div>
      </div>
    </section>
  );
}
