import Link from "next/link";
import type { Dict } from "@/lib/i18n";

/** Numbered pagination. `href(n)` builds the link for page n. Renders nothing for one page. */
export function Pager({ page, pages, href, t }: { page: number; pages: number; href: (n: number) => string; t: Dict }) {
  if (pages <= 1) return null;
  return (
    <nav className="pager wrap num" aria-label={t.pagination}>
      {page > 1 && <Link href={href(page - 1)} aria-label={t.prevPage}><span className="arrow">‹</span></Link>}
      {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
        <Link key={n} href={href(n)} aria-current={n === page ? "page" : undefined}>{n}</Link>
      ))}
      {page < pages && <Link href={href(page + 1)} aria-label={t.nextPage}><span className="arrow">›</span></Link>}
    </nav>
  );
}
