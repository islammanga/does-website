import type { MetadataRoute } from "next";
import { getSitemap } from "@/lib/data";
import { LOCALES } from "@/lib/i18n";
import { origin } from "@/lib/seo";

export const dynamic = "force-dynamic";

/** /sitemap.xml — every public page in both languages, each linked to its other-language twin. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [base, { projects, developers }] = await Promise.all([origin(), getSitemap()]);
  const entry = (path: string, lastModified?: string, priority = 0.6): MetadataRoute.Sitemap =>
    LOCALES.map((l) => ({
      url: `${base}/${l}${path}`,
      ...(lastModified ? { lastModified: new Date(lastModified) } : {}),
      priority,
      alternates: { languages: Object.fromEntries(LOCALES.map((x) => [x, `${base}/${x}${path}`])) },
    }));
  return [
    ...entry("", undefined, 1),
    ...entry("/projects", undefined, 0.9),
    ...entry("/map", undefined, 0.6),
    ...entry("/developers", undefined, 0.7),
    ...entry("/about", undefined, 0.4),
    ...entry("/contact", undefined, 0.4),
    ...entry("/privacy", undefined, 0.2),
    ...projects.flatMap((r) => entry(`/projects/${r.slug}`, r.updated_at, 0.8)),
    ...developers.flatMap((r) => entry(`/developers/${r.slug}`, r.updated_at, 0.6)),
  ];
}
