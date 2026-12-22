// Privacy (design/source/Privacy.dc.html). The owner's own text comes from Site settings
// (privacy_en / privacy_ar, added by supabase/16-redesign.sql): each "## Heading" line starts a
// section. Until it is written, the page shows only statements that are true of this site today.
import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { dict, fill, L, type Dict, type Locale } from "@/lib/i18n";
import { getSettings } from "@/lib/data";

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = dict(locale);
  return pageMeta({ locale, path: "/privacy", title: t.pvKicker, description: t.pvSub });
}

/** "## What we collect\ntext…\n## Why…" → [["What we collect", "text…"], …] */
function sections(text: string): [string, string][] {
  return text.split(/^##\s+/m).map((x) => x.trim()).filter(Boolean).map((x) => {
    const [head, ...rest] = x.split("\n");
    return [head.trim(), rest.join("\n").trim()];
  });
}

export default async function PrivacyPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  const t = dict(locale);
  const s = await getSettings();
  const own = L(s, "privacy", locale);
  const email = s.email || (locale === "ar" ? "بريدنا الإلكتروني" : "our email address");
  const rows = own ? sections(own) : [1, 2, 3, 4, 5].map((i) => [
    t[`pv${i}T` as keyof Dict], fill(t[`pv${i}D` as keyof Dict], { e: email }),
  ] as [string, string]);
  const company = [locale === "ar" ? "دوز للاستثمار" : "Dose Investment", s.commercial_reg_no, L(s, "address", locale)].filter(Boolean).join(" · ");

  return (
    <section className="on-light pv">
      <div className="wrap">
        <span className="kicker">{t.pvKicker}</span>
        <h1 className="h-h2 h-h2--xl">{t.pvT1} <em>{t.pvT2}</em></h1>
        <p className="pv-sub">{t.pvSub}</p>
        <dl className="pv-rows">
          {rows.map(([h, d]) => <div key={h}><dt>{h}</dt><dd>{d}</dd></div>)}
        </dl>
        <p className="pv-co">{company}</p>
      </div>
    </section>
  );
}
