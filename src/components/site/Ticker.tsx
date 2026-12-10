import { L, type Locale, type Dict } from "@/lib/i18n";
import type { Row } from "@/lib/data";

export function Ticker({ items, locale, t }: { items: Row[]; locale: Locale; t: Dict }) {
  if (!items.length) return null;
  const loop = [...items, ...items]; // doubled so the scroll loops seamlessly
  return (
    <div className="ticker" role="region" aria-label={t.latest}>
      <div className="ticker-label">{t.latest}</div>
      <div className="ticker-view">
        <div className="ticker-track">
          {loop.map((n, i) => (
            <a key={i} className="ticker-item" href={n.link_url || "#"} aria-hidden={i >= items.length || undefined} tabIndex={i >= items.length ? -1 : undefined}>
              {L(n, "text", locale)}
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
