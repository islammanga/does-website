import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { dict, dirOf, isLocale, type Locale } from "@/lib/i18n";
import { getNews, getSettings, mediaUrl } from "@/lib/data";
import { indexable, origin } from "@/lib/seo";
import { isConfigured, turnstile } from "@/lib/env";
import { Ticker } from "@/components/site/Ticker";
import { NavProgress } from "@/components/NavProgress";
import { Header, Footer, FloatingContact } from "@/components/site/Chrome";
import { TopShell } from "@/components/site/TopShell";
import { Reveal } from "@/components/site/Reveal";
import { Booking } from "@/components/site/Booking";
import "../../site.css";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale: raw } = await params;
  const t = dict(isLocale(raw) ? raw : "en");
  const [base, index, s] = await Promise.all([origin(), indexable(), getSettings()]);
  const image = mediaUrl(s.hero_image_url);
  return {
    metadataBase: new URL(base),
    title: { default: "Dose Investment", template: "%s · Dose Investment" },
    description: t.metaHomeDesc,
    // Listed by search engines only on the real domain (see lib/seo.tsx).
    robots: index ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: { siteName: "Dose Investment", ...(image ? { images: [image] } : {}) },
  };
}

// The redesign's fonts (design/HANDOFF.md §3): Cormorant Garamond + Outfit; Arabic: Amiri + IBM Plex Sans Arabic.
const FONTS_EN =
  "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;1,300;1,400&family=Outfit:wght@300;400;500;600&display=swap";
const FONTS_AR =
  "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;1,300&family=Outfit:wght@300;400;500;600&family=Amiri:wght@400;700&family=IBM+Plex+Sans+Arabic:wght@300;400;500;600&display=swap";

export default async function SiteLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  if (!isLocale(raw)) notFound();
  const locale = raw as Locale;
  const t = dict(locale);
  const [settings, news] = await Promise.all([getSettings(), getNews()]);

  return (
    <html lang={locale} dir={dirOf(locale)}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={locale === "ar" ? FONTS_AR : FONTS_EN} />
      </head>
      <body>
        <NavProgress />
        {!isConfigured() && (
          <div style={{ background: "#b4553d", color: "#fff", padding: "10px 20px", fontSize: 14 }}>
            The database is not connected yet. Add the Supabase keys (SETUP.md, step 4).
          </div>
        )}
        <TopShell locale={locale}>
          <Ticker items={news} locale={locale} t={t} />
          <Header locale={locale} t={t} />
        </TopShell>
        <main>{children}</main>
        <Footer locale={locale} t={t} s={settings} />
        <FloatingContact locale={locale} t={t} s={settings} />
        <Booking locale={locale} turnstileKey={turnstile()?.siteKey} wa={(settings.whatsapp_number ?? "").replace(/[^\d]/g, "")} tel={settings.phone_number ?? ""} />
        <Reveal />
      </body>
    </html>
  );
}
