"use client";
// Desktop: round WhatsApp and Call buttons in the bottom corner, hidden while the footer
// is on screen so they never cover it. Phone (≤ 760px): a bar along the bottom instead.
import Link from "next/link";
import { useEffect, useState } from "react";
import { WhatsAppIcon, PhoneIcon } from "./Icons";

type T = { whatsapp: string; call: string; whatsappUs: string; callNow: string; bookCallFree: string; quickContact: string };

export function ContactButtons({ wa, tel, bookHref, t }: { wa: string; tel: string; bookHref: string; t: T }) {
  const [footerInView, setFooterInView] = useState(false);

  useEffect(() => {
    const footer = document.querySelector(".site-footer");
    if (!footer || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setFooterInView(e.isIntersecting), { rootMargin: "0px 0px -40px 0px" });
    io.observe(footer);
    return () => io.disconnect();
  }, []);

  return (
    <aside aria-label={t.quickContact}>
      {(wa || tel) && (
        <div className={`fab${footerInView ? " is-hidden" : ""}`} aria-hidden={footerInView || undefined}>
          {wa && (
            <span className="fab-wrap">
              <span className="fab-ping" aria-hidden="true" />
              <a className="wa" href={wa} target="_blank" rel="noopener noreferrer" aria-label={t.whatsappUs} tabIndex={footerInView ? -1 : undefined}>
                <span className="fab-label">{t.whatsappUs}</span>
                <span className="fab-icon"><WhatsAppIcon size={22} /></span>
              </a>
            </span>
          )}
          {tel && (
            <a className="tel" href={tel} aria-label={t.callNow} tabIndex={footerInView ? -1 : undefined}>
              <span className="fab-label">{t.callNow}</span>
              <span className="fab-icon"><PhoneIcon size={21} /></span>
            </a>
          )}
        </div>
      )}
      <div className="mbar">
        {wa && <a href={wa} target="_blank" rel="noopener noreferrer" aria-label={t.whatsapp}><WhatsAppIcon size={20} /></a>}
        {tel && <a href={tel} aria-label={t.call}><PhoneIcon size={19} /></a>}
        <Link href={bookHref} className="btn btn--primary" data-book="">{t.bookCallFree}</Link>
      </div>
    </aside>
  );
}
