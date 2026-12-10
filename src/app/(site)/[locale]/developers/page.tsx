import Link from "next/link";
import type { Metadata } from "next";
import { dict, L, type Locale } from "@/lib/i18n";
import { getDevelopers, mediaUrl } from "@/lib/data";

export const metadata: Metadata = { title: "Developers" };

// Basic working version — replace the layout once this page is designed.
export default async function DevelopersPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const t = dict(locale);
  const devs = await getDevelopers();
  return (
    <section className="wrap" style={{ paddingBlock: "56px 0" }}>
      <div className="crumbs"><Link href={`/${locale}`}>{t.home}</Link><span>/</span>{t.developers}</div>
      <h1 style={{ fontSize: "clamp(44px, 5vw, 72px)", marginBottom: 48 }}>{t.developers}</h1>
      <div className="cards">
        {devs.map((d) => (
          <Link key={d.id} href={`/${locale}/projects?developer=${d.slug}`} className="card">
            <div className="photo" style={{ aspectRatio: "3 / 2", background: "var(--cream)", padding: 32 }}>
              {d.logo_url ? <img src={mediaUrl(d.logo_url)} alt="" style={{ objectFit: "contain" }} /> : <span style={{ color: "#6b6455" }}>{L(d, "name", locale)}</span>}
            </div>
            <div className="card-body">
              <div className="card-title">{L(d, "name", locale)}</div>
              <div className="card-meta" style={{ marginTop: 6 }}>{d.project_count} {t.projectsCount}</div>
              {L(d, "description", locale) && <p className="muted" style={{ fontSize: 14, margin: "10px 0 0" }}>{L(d, "description", locale)}</p>}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
