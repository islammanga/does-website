import type { MetadataRoute } from "next";
import { indexable, origin } from "@/lib/seo";

// Read on each request: the answer depends on the address (see lib/seo.tsx).
export const dynamic = "force-dynamic";

/** /robots.txt — on the real domain: everything public, not the private areas. Elsewhere: nothing. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  if (!(await indexable())) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/dashboard", "/login", "/forgot-password", "/reset-password", "/auth", "/*?preview="] },
    sitemap: `${await origin()}/sitemap.xml`,
  };
}
