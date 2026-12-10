import Link from "next/link";
import { L, type Dict, type Locale } from "@/lib/i18n";
import type { Row } from "@/lib/data";
import { Nav, LangSwitch } from "./Nav";
import { WhatsAppIcon, PhoneIcon } from "./Icons";

export function Logo({ href }: { href: string }) {
  return (
    <Link href={href} className="logo" aria-label="Dose Investment — home">
      <b>DOSE</b>
      <small>INVESTMENT</small>
    </Link>
  );
}

export function Header({ locale, t }: { locale: Locale; t: Dict }) {
  const p = `/${locale}`;
  return (
    <header className="header">
      <div className="wrap header-in">
        <Logo href={p} />
        <Nav
          items={[
            { href: p, label: t.home },
            { href: `${p}/projects`, label: t.projects },
            { href: `${p}/developers`, label: t.developers },
            { href: `${p}/about`, label: t.about },
            { href: `${p}/contact`, label: t.contact },
          ]}
        />
        <div className="header-actions">
          <LangSwitch locale={locale} label={t.switchLang} />
          <Link href={`${p}/contact`} className="btn btn-outline" style={{ minHeight: 44, padding: "0 22px" }}>
            {t.talkToAdvisor}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function Footer({ locale, t, s }: { locale: Locale; t: Dict; s: Row }) {
  const p = `/${locale}`;
  const socials = [
    ["Instagram", s.instagram_url], ["Facebook", s.facebook_url], ["LinkedIn", s.linkedin_url], ["YouTube", s.youtube_url],
  ].filter(([, u]) => u);
  return (
    <footer className="wrap">
      <div className="footer">
        <div><Logo href={p} /></div>
        <div>
          <h4>{t.explore}</h4>
          <Link href={`${p}/projects`}>{t.projects}</Link>
          <Link href={`${p}/developers`}>{t.developers}</Link>
          <Link href={`${p}/about`}>{t.about}</Link>
          <Link href="/login">{t.partnerSignIn}</Link>
        </div>
        <div>
          <h4>{t.contact}</h4>
          {s.email && <a href={`mailto:${s.email}`}>{s.email}</a>}
          {s.phone_number && <a href={`tel:${s.phone_number}`} dir="ltr">{s.phone_number}</a>}
          {L(s, "address", locale) && <span>{L(s, "address", locale)}</span>}
        </div>
        {socials.length > 0 && (
          <div>
            <h4>{t.follow}</h4>
            {socials.map(([n, u]) => <a key={n} href={u} target="_blank" rel="noopener noreferrer">{n}</a>)}
          </div>
        )}
        <div className="legal">© {new Date().getFullYear()} Dose Investment. {t.rights}</div>
      </div>
    </footer>
  );
}

export function FloatingContact({ locale, t, s }: { locale: Locale; t: Dict; s: Row }) {
  const wa = (s.whatsapp_number ?? "").replace(/[^\d]/g, "");
  const msg = L(s, "whatsapp_message", locale);
  const showWa = s.show_whatsapp !== false && wa;
  const showTel = s.show_call !== false && s.phone_number;
  if (!showWa && !showTel) return null;
  return (
    <div className="fab">
      {showWa && (
        <a className="wa" href={`https://wa.me/${wa}${msg ? `?text=${encodeURIComponent(msg)}` : ""}`} target="_blank" rel="noopener noreferrer" aria-label={t.whatsapp}>
          <WhatsAppIcon />
        </a>
      )}
      {showTel && (
        <a className="tel" href={`tel:${s.phone_number}`} aria-label={t.call}>
          <PhoneIcon />
        </a>
      )}
    </div>
  );
}
