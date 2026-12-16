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
 */
export function cached<A extends unknown[], R>(name: string, fn: (...args: A) => Promise<R>) {
  const c = unstable_cache(fn, ["v1", name], { tags: [SITE_TAG], revalidate: MAX_AGE });
  return (...args: A): Promise<R> => (isConfigured() ? c(...args) : fn(...args));
}

/** Call after any change visitors can see (admin saves, market import, plan edits). */
export function refreshSite() {
  revalidateTag(SITE_TAG);
  revalidatePath("/", "layout");
}
