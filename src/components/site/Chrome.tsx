import Link from "next/link";
import { digits, L, type Dict, type Locale } from "@/lib/i18n";
import type { Row } from "@/lib/data";
import { Nav, LangSwitch } from "./Nav";
import { PhoneMenu } from "./PhoneMenu";
import { ContactButtons } from "./ContactButtons";
import { telHref } from "@/lib/phone";

/** The gold Dose Investment logo (public/brand/dose-logo-gold.svg, 364 × 142). */
export function Logo({ href, label, height = 40 }: { href: string; label: string; height?: number }) {
  return (
    <Link href={href} className="logo" aria-label={label}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/dose-logo-gold.svg" alt="" width={Math.round((height * 364) / 142)} height={height} />
    </Link>
  );
}

/** Where "Book a call" goes until the booking pop-up is built (redesign step 2). */
const bookHref = (locale: Locale) => `/${locale}/contact`;

export function Header({ locale, t }: { locale: Locale; t: Dict }) {
  const p = `/${locale}`;
  const items = [
    { href: `${p}/projects`, label: t.projects },
    { href: `${p}/map`, label: t.navMap },
    { href: `${p}/developers`, label: t.developers },
    { href: `${p}/about`, label: t.about },
    { href: `${p}/contact`, label: t.contact },
  ];
  return (
    <header className="header">
      <div className="wrap header-in">
        <Logo href={p} label={t.homeLink} />
        <Nav items={items} label={t.mainNav} />
        <div className="header-actions">
          <LangSwitch locale={locale} label={t.switchLang} />
          <Link href={bookHref(locale)} className="btn btn--header" data-book="">{t.bookCall}</Link>
          <PhoneMenu
            locale={locale}
            items={[{ href: p, label: t.home }, ...items]}
            t={{ openMenu: t.openMenu, closeMenu: t.closeMenu, menu: t.menu, mainNav: t.mainNav, homeLink: t.homeLink, switchLang: t.switchLang, talkToAdvisor: t.talkToAdvisor }}
            bookHref={bookHref(locale)}
          />
        </div>
      </div>
    </header>
  );
}

export function Footer({ locale, t, s }: { locale: Locale; t: Dict; s: Row }) {
  const p = `/${locale}`;
  const wa = (s.whatsapp_number ?? "").replace(/[^\d]/g, "");
  const address = L(s, "address", locale);
  const socials = [
    ["Instagram", "إنستجرام", s.instagram_url], ["Facebook", "فيسبوك", s.facebook_url],
    ["LinkedIn", "لينكدإن", s.linkedin_url], ["YouTube", "يوتيوب", s.youtube_url],
    ["TikTok", "تيك توك", s.tiktok_url],
  ].filter(([, , u]) => u);
  const ar = locale === "ar";
  const regs = [
    s.commercial_reg_no && `${ar ? "سجل تجاري رقم" : "Commercial reg. no."} ${digits(String(s.commercial_reg_no), locale)}`,
    s.brokerage_licence_no && `${ar ? "ترخيص وساطة رقم" : "Brokerage licence no."} ${digits(String(s.brokerage_licence_no), locale)}`,
  ].filter(Boolean).join(" · ");
  return (
    <footer className="site-footer">
      <div className="wrap footer">
        <div>
          <Logo href={p} label={t.homeLink} height={44} />
          <p>{t.tagline}</p>
        </div>
        <div>
          <h2>{t.explore}</h2>
          <Link href={`${p}/projects`}>{t.projects}</Link>
          <Link href={`${p}/map`}>{t.navMap}</Link>
          <Link href={`${p}/developers`}>{t.developers}</Link>
          <Link href={`${p}/about`}>{t.about}</Link>
          <Link href={`${p}/contact`}>{t.contact}</Link>
        </div>
        {(s.phone_number || wa || s.email || address) && (
          <div>
            <h2>{t.contact}</h2>
            {s.phone_number && <a href={telHref(s.phone_number)} dir="ltr">{s.phone_number}</a>}
            {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">{t.whatsapp}</a>}
            {s.email && <a href={`mailto:${s.email}`}>{s.email}</a>}
            {address && <address>{address}</address>}
          </div>
        )}
        {socials.length > 0 && (
          <div>
            <h2>{t.follow}</h2>
            {socials.map(([en, ar, u]) => <a key={en} href={u} target="_blank" rel="noopener noreferrer">{locale === "ar" ? ar : en}</a>)}
          </div>
        )}
      </div>
      <div className="wrap legal">
        <span>© {digits(String(new Date().getFullYear()), locale)} {locale === "ar" ? "دوز للاستثمار" : "Dose Investment"}. {t.rights}{regs && <> · {regs}</>}</span>
        <span className="legal-links"><Link href={`/${locale}/privacy`}>{t.privacy}</Link><Link href="/login">{t.partnerSignIn}</Link></span>
      </div>
    </footer>
  );
}

export function FloatingContact({ locale, t, s }: { locale: Locale; t: Dict; s: Row }) {
  const wa = (s.whatsapp_number ?? "").replace(/[^\d]/g, "");
  const msg = L(s, "whatsapp_message", locale);
  return (
    <ContactButtons
      wa={s.show_whatsapp !== false && wa ? `https://wa.me/${wa}${msg ? `?text=${encodeURIComponent(msg)}` : ""}` : ""}
      tel={s.show_call !== false && s.phone_number ? telHref(s.phone_number) : ""}
      bookHref={bookHref(locale)}
      t={{ whatsapp: t.whatsapp, call: t.call, whatsappUs: t.whatsappUs, callNow: t.callNow, bookCallFree: t.bookCallFree, quickContact: t.quickContact }}
    />
  );
}
