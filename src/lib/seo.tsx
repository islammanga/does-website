// Technical SEO: page addresses, language links, link previews and structured data.
//
// Search engines may list the site only on its real domain. Until SITE_URL is set
// (a Cloudflare variable, set when the domain is connected), and on any other address
// such as the temporary workers.dev one, every page says "noindex" and robots.txt
// asks crawlers to stay away. So the temporary address never competes with the real one.
import type { Metadata } from "next";
import { headers } from "next/headers";
import { siteUrl } from "@/lib/env";
import { getSettings, mediaUrl } from "@/lib/data";
import { LOCALES, type Locale } from "@/lib/i18n";

/** The address this request came in on, e.g. https://does-website.….workers.dev */
export async function requestOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** True only on the real domain (SITE_URL). */
export async function indexable(): Promise<boolean> {
  const site = siteUrl();
  return Boolean(site) && new URL(site).host === new URL(await requestOrigin()).host;
}

/** Absolute base for links in metadata, sitemaps and structured data. */
export async function origin(): Promise<string> {
  return siteUrl() || (await requestOrigin());
}

const OG_LOCALE: Record<Locale, string> = { en: "en_US", ar: "ar_EG" };

/**
 * Metadata for a public page. `path` is the address after the language, e.g. "/projects/oro"
 * ("" for the home page). Adds the canonical address, the English/Arabic language links,
 * and the link preview (WhatsApp, Facebook, LinkedIn, X).
 */
export async function pageMeta(o: {
  locale: Locale; path: string; title?: string; description?: string; image?: string; type?: "website" | "article";
  /** Use the title as is, without " · Dose Investment" (the home page). */ absolute?: boolean;
}): Promise<Metadata> {
  // No picture of its own: the home page's main photo, so shared links never look empty.
  const image = o.image || mediaUrl((await getSettings()).hero_image_url) || undefined;
  const languages: Record<string, string> = {};
  for (const l of LOCALES) languages[l] = `/${l}${o.path}`;
  languages["x-default"] = `/en${o.path}`;
  const description = o.description ? clip(o.description, 160) : undefined;
  return {
    ...(o.title ? { title: o.absolute ? { absolute: o.title } : o.title } : {}),
    ...(description ? { description } : {}),
    alternates: { canonical: `/${o.locale}${o.path}`, languages },
    openGraph: {
      type: o.type ?? "website",
      siteName: "Dose Investment",
      url: `/${o.locale}${o.path}`,
      locale: OG_LOCALE[o.locale],
      alternateLocale: LOCALES.filter((l) => l !== o.locale).map((l) => OG_LOCALE[l]),
      ...(o.title ? { title: o.title } : {}),
      ...(description ? { description } : {}),
      ...(image ? { images: [image] } : {}),
    },
    twitter: { card: image ? "summary_large_image" : "summary" },
  };
}

/** Shortens text to a whole word, for descriptions. */
export function clip(text: string, max: number): string {
  const s = text.replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 30))}…`;
}

/** A breadcrumb trail for search results ("Home › Projects › Oro"). Paths start with "/". */
export function crumbs(base: string, items: [name: string, path: string][]) {
  return {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: base + path })),
  };
}

/** Structured data (schema.org) for search engines, as a <script> tag. */
export function JsonLd({ data }: { data: object }) {
  // "<" is escaped so text from the database can never close the script tag.
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
