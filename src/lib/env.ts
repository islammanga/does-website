// Read at request time (not build time), so keys can be changed in the
// Cloudflare dashboard without rebuilding the site.
export const supabaseUrl = () => process.env.SUPABASE_URL ?? "";
export const supabaseAnonKey = () => process.env.SUPABASE_ANON_KEY ?? "";

export function isConfigured() {
  return Boolean(supabaseUrl() && supabaseAnonKey());
}

// New-lead email alerts (optional). Stored as Cloudflare Secrets. Without RESEND_API_KEY, no emails are sent.
export const leadAlert = () => ({
  apiKey: process.env.RESEND_API_KEY ?? "",
  to: process.env.LEAD_ALERT_TO ?? "",
  from: process.env.LEAD_ALERT_FROM || "Dose Investment <onboarding@resend.dev>",
});
