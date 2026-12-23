// Contact (design/source/Contact.dc.html). Editable in Admin → Site settings: contact details,
// Contact page intro, opening hours and the office map pin.
import Link from "next/link";
import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { turnstile } from "@/lib/env";
import { dict, L, lines, type Locale } from "@/lib/i18n";
import { getSettings } from "@/lib/data";
import { BUDGETS, DESTINATIONS } from "@/lib/search-options";
import { ContactWizard } from "@/components/site/contact/ContactWizard";
import { Clocks } from "@/components/site/contact/Clocks";
import { PhoneIcon, WhatsAppIcon } from "@/components/site/Icons";
import { telHref } from "@/lib/phone";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const t = dict((await params).locale);
  return pageMeta({ locale: (await params).locale, path: "/contact", title: t.contact, description: t.contactBody });
}

const osm = (lat: number, lng: number) =>
  `https://www.openstreetmap.org/export/embed.html?bbox=${lng - 0.012}%2C${lat - 0.008}%2C${lng + 0.012}%2C${lat + 0.008}&layer=mapnik&marker=${lat}%2C${lng}`;

const CalIcon = () => <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><rect x="3" y="5" width="18" height="16" rx="1" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>;
const MailIcon = () => <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><rect x="3" y="5" width="18" height="14" rx="1" /><path d="m3 7 9 6 9-6" /></svg>;

export default async function ContactPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const t = dict(locale);
  const p = `/${locale}`;
  const s = await getSettings();
  const ar = locale === "ar";
  const wa = (s.whatsapp_number ?? "").replace(/[^\d]/g, "");
  const tel = s.phone_number ?? "";
  const address = L(s, "address", locale);
  const hours = lines(L(s, "hours", locale)).map((l) => l.split("|").map((x) => x.trim()));
  const lat = s.office_lat != null ? Number(s.office_lat) : null;
  const lng = s.office_lng != null ? Number(s.office_lng) : null;
  const hasMap = lat != null && lng != null && !Number.isNaN(lat) && !Number.isNaN(lng);
  const mapsUrl = hasMap ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}` : address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : "";

  const cards = [
    wa && { href: `https://wa.me/${wa}`, ext: true, icon: <WhatsAppIcon size={18} />, title: t.whatsapp, line: `+${wa}`, ltr: true, note: t.ctWaNote },
    tel && { href: telHref(tel), icon: <PhoneIcon size={18} />, title: t.ctCallT, line: tel, ltr: true, note: hours[0]?.join(" · ") ?? "" },
    { href: `${p}/contact#book`, book: true, icon: <CalIcon />, title: t.ctMeetT, line: t.ctMeetD, note: t.ctMeetNote },
    s.email && { href: `mailto:${s.email}`, icon: <MailIcon />, title: t.email, line: s.email, ltr: true, note: t.ctEmailNote },
  ].filter(Boolean) as { href: string; ext?: boolean; book?: boolean; icon: React.ReactNode; title: string; line: string; ltr?: boolean; note: string }[];

  const areas = DESTINATIONS.map((d) => ({ icon: ["north-coast", "ain-sokhna"].includes(d.key) ? "≈" : "◎", label: ar ? d.ar : d.en, sub: ar ? d.kickAr : d.kickEn }));
  const budgets = BUDGETS.filter((b) => b.v).map((b) => (ar ? b.ar : b.en));
  const cities = [["clkCairo", "Africa/Cairo"], ["clkRiyadh", "Asia/Riyadh"], ["clkDubai", "Asia/Dubai"], ["clkLondon", "Europe/London"]].map(([k, tz]) => {
    const [name, note] = (t[k as keyof typeof t] as string).split("|");
    return { name, note, tz };
  });
  const faqs = [[t.faq2Q, t.faq2A], [t.faq3Q, t.faq3A], [t.faq4Q, t.faq4A]];

  return (
    <>
      <section className="ct-hero">
        <div className="wrap ct-hero-in">
          <div>
            <span className="kicker ct-live"><i aria-hidden="true" />{t.ctKick}</span>
            <h1 className="h-h2 h-h2--xl">{t.ctT1}<br /><em>{t.ctT2}</em></h1>
            <p>{L(s, "contact_intro", locale) || t.ctSub}</p>
            <div className="ct-cards">
              {cards.map((c) => (
                <a key={c.title} href={c.href} className="ct-card" {...(c.ext ? { target: "_blank", rel: "noopener noreferrer" } : {})} {...(c.book ? { "data-book": "" } : {})}>
                  <span className="ct-card-top"><span className="ct-ic">{c.icon}</span><span className="ct-go" aria-hidden="true">↗</span></span>
                  <b>{c.title}</b>
                  <span className="ct-line" dir={c.ltr ? "ltr" : undefined}>{c.line}</span>
                  {c.note && <span className="ct-note">{c.note}</span>}
                </a>
              ))}
            </div>
          </div>
          <ContactWizard t={t} locale={locale} areas={areas} budgets={budgets} turnstileKey={turnstile()?.siteKey} reach={{ wa, tel }} source={`${p}/contact`} />
        </div>
      </section>

      <section className="on-light ct-abroad">
        <div className="wrap">
          <div className="h-head">
            <div><span className="kicker">{t.abroadKicker}</span><h2 className="h-h2">{t.abroadT1} <em>{t.abroadT2}</em></h2></div>
            <p className="ab-sub">{t.abroadSub}</p>
          </div>
          <Clocks cities={cities} locale={locale} />
        </div>
      </section>

      {(address || hours.length > 0 || hasMap) && (
        <section className="on-light ct-visit">
          <div className="wrap ct-visit-in">
            <div>
              <span className="kicker">{t.visitKicker}</span>
              <h2 className="h-h2">{t.visitT1}<br /><em>{t.visitT2}</em></h2>
              <dl className="ct-rows">
                {address && <div><dt>{t.address}</dt><dd>{address}</dd></div>}
                {hours.length > 0 && <div><dt>{t.hours}</dt><dd>{hours.map(([d, tm], i) => <span key={i} className="num">{d}{tm ? ` · ${tm}` : ""}</span>)}</dd></div>}
              </dl>
              <div className="ct-visit-btns">
                <Link href={`${p}/contact`} className="btn btn--dark" data-book="">{t.bookOffice}</Link>
                {mapsUrl && <a href={mapsUrl} className="btn btn--outline-dark" target="_blank" rel="noopener noreferrer">{t.openMaps}</a>}
              </div>
            </div>
            <div className="ct-map">
              {hasMap ? <iframe title={t.officeMap} loading="lazy" src={osm(lat!, lng!)} />
                : <span className="ct-pin"><b>{ar ? "دوز للاستثمار" : "Dose Investment"}</b><i aria-hidden="true" /></span>}
            </div>
          </div>
        </section>
      )}

      <section className="on-light ct-faq">
        <div className="wrap ct-faq-in">
          <span className="kicker">{t.faqKicker}</span>
          <h2 className="h-h2">{t.faqT1} <em>{t.faqT2}</em></h2>
          <div className="ct-qs">
            {faqs.map(([q, a], i) => (
              <details key={i} open={i === 0}>
                <summary>{q}<span className="ct-plus" aria-hidden="true" /></summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
