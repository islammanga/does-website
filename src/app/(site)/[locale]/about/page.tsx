import Link from "next/link";
import type { Metadata } from "next";
import { dict, L, type Locale } from "@/lib/i18n";
import { getSettings, mediaUrl } from "@/lib/data";

export const metadata: Metadata = { title: "About us" };

// Basic working version — replace the layout once this page is designed.
export default async function AboutPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const t = dict(locale);
  const s = await getSettings();
  const img = mediaUrl(s.about_image_url);
  return (
    <section className="wrap" style={{ paddingBlock: "56px 0" }}>
      <div className="crumbs"><Link href={`/${locale}`}>{t.home}</Link><span>/</span>{t.about}</div>
      <div className="split" style={{ alignItems: "flex-start" }}>
        <div>
          <h1 style={{ fontSize: "clamp(44px, 5vw, 72px)", marginBottom: 24 }}>{L(s, "about_title", locale)}</h1>
          <p className="muted" style={{ whiteSpace: "pre-line" }}>{L(s, "about_body", locale) || t.pageAwaitingDesign}</p>
        </div>
        <div className="photo" style={{ aspectRatio: "4 / 5" }}>{img && <img src={img} alt="" />}</div>
      </div>
    </section>
  );
}
