// AWAITING DESIGN — built with the existing visual language (project page form + location box).
// Editable in Admin → Site settings: Contact details, Contact page (intro, hours, map pin).
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { turnstile } from "@/lib/env";
import type { Metadata } from "next";
import { dict, L, lines, type Locale } from "@/lib/i18n";
import { getSettings } from "@/lib/data";
import { LeadForm } from "@/components/site/LeadForm";
import { PhoneIcon, WhatsAppIcon } from "@/components/site/Icons";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const t = dict((await params).locale);
  return pageMeta({ locale: (await params).locale, path: "/contact", title: t.contact, description: t.contactBody });
}

/** OpenStreetMap embed around a point (same embed as the project page). */
const osm = (lat: number, lng: number) =>
  `https://www.openstreetmap.org/export/embed.html?bbox=${lng - 0.012}%2C${lat - 0.008}%2C${lng + 0.012}%2C${lat + 0.008}&layer=mapnik&marker=${lat}%2C${lng}`;

export default async function ContactPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const t = dict(locale);
  const p = `/${locale}`;
  const s = await getSettings();
  const wa = (s.whatsapp_number ?? "").replace(/[^\d]/g, "");
  const address = L(s, "address", locale);
  const hours = lines(L(s, "hours", locale)).map((l) => l.split("|").map((x) => x.trim()));
  const lat = s.office_lat != null ? Number(s.office_lat) : null;
  const lng = s.office_lng != null ? Number(s.office_lng) : null;
  const hasMap = lat != null && lng != null && !Number.isNaN(lat) && !Number.isNaN(lng);

  return (
    <>
      <section className="wrap page-head">
        <div>
          <div className="crumbs"><Link href={p}>{t.home}</Link><span>/</span><b>{t.contact}</b></div>
          <h1>{t.contactTitle}</h1>
        </div>
        <p className="muted">{L(s, "contact_intro", locale) || t.contactBody}</p>
      </section>

      <section className="wrap detail-body" style={{ paddingTop: 16 }}>
        <div className="detail-main">
          <div className="kicker" style={{ marginTop: 28 }}>{t.reachUs}</div>
          <ul className="contact-list">
            {s.phone_number && (
              <li><span className="label">{t.phone}</span><a href={`tel:${s.phone_number.replace(/\s/g, "")}`} dir="ltr"><PhoneIcon size={18} />{s.phone_number}</a></li>
            )}
            {wa && (
              <li><span className="label">{t.whatsapp}</span><a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" dir="ltr"><WhatsAppIcon size={18} />+{wa}</a></li>
            )}
            {s.email && <li><span className="label">{t.email}</span><a href={`mailto:${s.email}`}>{s.email}</a></li>}
            {address && <li><span className="label">{t.address}</span><span>{address}</span></li>}
          </ul>

          {hours.length > 0 && (
            <>
              <div className="kicker" style={{ marginTop: 56 }}>{t.hours}</div>
              <ul className="hours">{hours.map(([day, time], i) => <li key={i}><span>{day}</span><span className="num">{time}</span></li>)}</ul>
            </>
          )}
        </div>

        <aside className="detail-side" aria-labelledby="contact-form-title">
          <h2 id="contact-form-title" style={{ fontSize: 32, marginBottom: 8 }}>{t.sendMessage}</h2>
          <p className="muted" style={{ margin: "0 0 24px", fontSize: 15 }}>{t.contactBody}</p>
          <LeadForm t={t} source={`${p}/contact`} withMessage turnstileKey={turnstile()?.siteKey} reach={{ wa, tel: s.phone_number ?? "" }} />
        </aside>
      </section>

      {hasMap && (
        <section className="wrap block">
          <div className="section-head" style={{ marginBottom: 24 }}>
            <div><div className="kicker">{t.location}</div><h2 style={{ marginBottom: 0 }}>{t.visitUs}</h2></div>
            <a className="link-line" href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`} target="_blank" rel="noopener noreferrer">{t.directions} <span className="arrow">→</span></a>
          </div>
          <div className="locbox">
            <div className="map photo">
              <iframe title={t.visitUs} loading="lazy" src={osm(lat!, lng!)} />
            </div>
            {(address || hours.length > 0) && (
              <ul>
                {address && <li><span>{address}</span></li>}
                {hours.map(([day, time], i) => <li key={i}><span>{day}</span><span className="num">{time}</span></li>)}
              </ul>
            )}
          </div>
        </section>
      )}
    </>
  );
}
