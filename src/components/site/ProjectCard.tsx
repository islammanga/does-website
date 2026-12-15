import Link from "next/link";
import { L, fmtNum, fmtPct, formatPrice, type Dict, type Locale, yearsWord } from "@/lib/i18n";
import { mediaUrl, type Row } from "@/lib/data";

export function ProjectCard({ p, locale, t, compact = false }: { p: Row; locale: Locale; t: Dict; compact?: boolean }) {
  const img = mediaUrl(p.cover_image_url);
  return (
    <Link href={`/${locale}/projects/${p.slug}`} className="card">
      <div className="photo">
        {img ? <img src={img} alt="" loading="lazy" /> : null}
        <span className="card-badge">{t[`status_${p.status}` as keyof Dict]}</span>
      </div>
      <div className="card-body">
        <div className="card-meta">{[L(p.developer, "name", locale), L(p.area, "name", locale)].filter(Boolean).join(" · ")}</div>
        <div className="card-title">{L(p, "name", locale)}</div>
        {!compact && L(p, "unit_types", locale) && <div className="muted" style={{ fontSize: 14, marginTop: 6 }}>{L(p, "unit_types", locale)}</div>}
        {compact ? (
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10, fontSize: 14 }}>
            <span className="num" style={{ color: "var(--gold)", fontWeight: 600 }}>{formatPrice(p.price_from, locale)}</span>
            <span className="arrow" style={{ color: "var(--gold)" }}>→</span>
          </div>
        ) : (
          <div className="card-facts">
            <div>{t.startingFrom}<b className="price num">{formatPrice(p.price_from, locale)}</b></div>
            <div>{t.downPayment}<b className="num">{fmtPct(p.down_payment_pct, locale)}</b></div>
            <div>{t.installments}<b className="num">{p.installment_years != null ? `${fmtNum(p.installment_years, locale)} ${yearsWord(p.installment_years, locale)}` : "—"}</b></div>
          </div>
        )}
      </div>
    </Link>
  );
}
