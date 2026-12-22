"use client";
// The ☰ button on phones and the full-screen dark menu it opens.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useActive, LangSwitch } from "./Nav";
import { MenuIcon, CloseIcon } from "./Icons";

type T = { openMenu: string; closeMenu: string; menu: string; mainNav: string; homeLink: string; switchLang: string; talkToAdvisor: string };
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function PhoneMenu({ locale, items, t, bookHref }: { locale: string; items: { href: string; label: string }[]; t: T; bookHref: string }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const closer = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const active = useActive();

  // Close after moving to another page.
  useEffect(() => { setOpen(false); }, [path]);

  useEffect(() => {
    if (!open) return;
    closer.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); opener.current?.focus(); return; }
      if (e.key !== "Tab" || !panel.current) return;
      // Keep the keyboard inside the menu while it is open.
      const f = panel.current.querySelectorAll<HTMLElement>("a, button");
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const num = (i: number) => {
    const n = String(i + 1).padStart(2, "0");
    return locale === "ar" ? n.replace(/\d/g, (d) => AR_DIGITS[+d]) : n;
  };

  return (
    <>
      <button ref={opener} type="button" className="round-btn menu-btn" aria-label={t.openMenu} aria-expanded={open} aria-controls="phone-menu" onClick={() => setOpen(true)}>
        <MenuIcon />
      </button>
      <div id="phone-menu" ref={panel} className="menu" role="dialog" aria-modal="true" aria-label={t.menu} hidden={!open}>
        <div className="menu-top">
          <Link href={`/${locale}`} className="logo" aria-label={t.homeLink}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/dose-logo-gold.svg" alt="" width={103} height={40} />
          </Link>
          <button ref={closer} type="button" className="round-btn" aria-label={t.closeMenu} onClick={() => { setOpen(false); opener.current?.focus(); }}>
            <CloseIcon />
          </button>
        </div>
        <nav aria-label={t.mainNav}>
          {items.map((i, n) => (
            <Link key={i.href} href={i.href} aria-current={active(i.href) ? "page" : undefined} onClick={() => setOpen(false)}>
              <span aria-hidden="true">{num(n)}</span>{i.label}
            </Link>
          ))}
        </nav>
        <div className="menu-foot">
          <LangSwitch locale={locale} label={t.switchLang} />
          <Link href={bookHref} className="btn btn--primary" data-book="" onClick={() => setOpen(false)}>{t.talkToAdvisor}</Link>
        </div>
      </div>
    </>
  );
}
