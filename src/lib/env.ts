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

// Mapbox public token (starts with "pk."), for the satellite map. Optional: without it the
// map uses Esri's free imagery. Public by design (it is sent to the browser), but kept as a
// Cloudflare variable so it can be changed or restricted to our domain without a rebuild.
export const mapboxToken = () => {
  const t = process.env.MAPBOX_TOKEN ?? "";
  return t.startsWith("pk.") ? t : "";
};
