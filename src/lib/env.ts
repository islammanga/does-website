// Read at request time (not build time), so keys can be changed in the
// Cloudflare dashboard without rebuilding the site.
export const supabaseUrl = () => process.env.SUPABASE_URL ?? "";
export const supabaseAnonKey = () => process.env.SUPABASE_ANON_KEY ?? "";

export function isConfigured() {
  return Boolean(supabaseUrl() && supabaseAnonKey());
}
