// Reads coordinates from a Google Maps link, following short links
// (maps.app.goo.gl/…) to where they lead. Google hosts only.
import { coordinates } from "./normalize";

const ALLOWED = /^(maps\.app\.goo\.gl|goo\.gl|maps\.google\.[a-z.]+|(www\.)?google\.[a-z.]+|consent\.google\.[a-z.]+)$/i;

/** Follows up to 3 redirects by hand (Google hosts only) and returns the first URL with coordinates. */
export async function resolveMapLink(link: string): Promise<[number, number] | null> {
  let url = link;
  for (let hop = 0; hop < 4; hop++) {
    const found = coordinates(url);
    if (found) return found;
    let u: URL;
    try { u = new URL(url); } catch { return null; }
    if (u.protocol !== "https:" || !ALLOWED.test(u.hostname)) return null;
    // Google's cookie-consent page carries the real address in ?continue=
    const cont = u.hostname.startsWith("consent.") ? u.searchParams.get("continue") : null;
    if (cont) { url = cont; continue; }
    if (hop === 3) return null;
    const res = await fetch(url, { redirect: "manual", headers: { "user-agent": "Mozilla/5.0 (compatible; DoseMapLookup/1.0)" }, signal: AbortSignal.timeout(6000) }).catch(() => null);
    const next = res?.headers.get("location");
    if (!res || !next) return null;
    url = new URL(next, url).toString();
  }
  return null;
}

