// Admin → Market data import → "Find map locations". Opens a few short Google
// Maps links (maps.app.goo.gl/…) per request, reads the coordinates from where
// they lead, and saves them. The page calls this repeatedly until none are left.
// Small batches keep each request well inside Cloudflare's limit of 50
// outgoing requests per visit.
import { refreshSite } from "@/lib/cache";
import { getCurrentProfile } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { resolveMapLink } from "@/lib/market/geo";

const BATCH = 8;
const fail = (status: number, message: string) => Response.json({ message }, { status });

export async function POST(req: Request) {
  const profile = await getCurrentProfile();
  if (!profile || !profile.is_active || profile.role !== "admin") return fail(403, "Only admins can do this. Sign in again.");
  let originHost = "";
  try { originHost = new URL(req.headers.get("origin") ?? "").host; } catch {}
  if (!originHost || ![req.headers.get("host"), new URL(req.url).host].includes(originHost)) return fail(403, "This request didn't come from the admin portal.");

  const supa = await serverClient();
  const { data: todo, error } = await supa
    .from("market_projects")
    .select("id, map_url")
    .is("latitude", null)
    .is("geo_checked_at", null)
    .like("map_url", "https://%")
    .limit(BATCH);
  if (error) return fail(500, "The list couldn't be read. Has supabase/09-partner-tools.sql been run?");

  let found = 0;
  const now = new Date().toISOString();
  await Promise.all((todo ?? []).map(async (p) => {
    const ll = await resolveMapLink(p.map_url).catch(() => null);
    if (ll) found++;
    await supa.from("market_projects")
      .update(ll ? { latitude: ll[0], longitude: ll[1], geo_checked_at: now } : { geo_checked_at: now })
      .eq("id", p.id);
  }));

  if (found) refreshSite(); // new locations reach the website map through a database trigger

  const { count: remaining } = await supa.from("market_projects").select("id", { count: "exact", head: true })
    .is("latitude", null).is("geo_checked_at", null).like("map_url", "https://%");
  return Response.json({ checked: todo?.length ?? 0, found, remaining: remaining ?? 0 });
}
