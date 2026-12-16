import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { isConfigured } from "@/lib/env";

/** Every cached public read carries this tag; `refreshSite()` clears them all at once. */
export const SITE_TAG = "site";

/** Kept for a day as a safety net. Admin edits clear the cache straight away (refreshSite),
 *  so this only matters for changes made outside the admin portal (e.g. SQL in Supabase).
 *  A long time also keeps us well inside Workers KV's free 1,000 writes a day. */
const MAX_AGE = 60 * 60 * 24;

/**
 * Wraps a public read so repeat visits are served from the cache (Workers KV in
 * production, a local folder with `next start`) instead of asking Supabase again.
 * The arguments are part of the cache key. Not used while the database is not
 * connected, so an empty "not configured" result is never stored.
 *
 * A read that fails (it throws, see `must` in lib/data.ts) is never cached: the error is
 * logged (Cloudflare → Workers Logs) and the page gets `fallback`, e.g. an empty list, so the
 * rest of the page still shows. Without a fallback the error goes on to the error page.
 */
export function cached<A extends unknown[], R>(name: string, fn: (...args: A) => Promise<R>, fallback?: R) {
  const c = unstable_cache(fn, ["v1", name], { tags: [SITE_TAG], revalidate: MAX_AGE });
  return guard(name, (...args: A) => (isConfigured() ? c(...args) : fn(...args)), fallback);
}

/** Logs a failed read and returns `fallback` instead (or rethrows when there is none). */
export function guard<A extends unknown[], R>(name: string, fn: (...args: A) => Promise<R>, fallback?: R) {
  return async (...args: A): Promise<R> => {
    try {
      return await fn(...args);
    } catch (e) {
      console.error(`[data] ${name} failed:`, (e as Error).message);
      if (fallback === undefined) throw e;
      return fallback;
    }
  };
}

/** Call after any change visitors can see (admin saves, market import, plan edits). */
export function refreshSite() {
  revalidateTag(SITE_TAG);
  revalidatePath("/", "layout");
}
