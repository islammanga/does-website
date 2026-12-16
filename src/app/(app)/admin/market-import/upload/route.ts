// Receives one part of the market data that the import page has already read
// from the Excel files in the browser, and passes it to the database's
// market_import function (each part is one transaction). The body (about
// 300 KB of JSON) is forwarded as text, without parsing, to stay within the Worker's CPU limit; the
// database checks it, and checks again that the caller is an admin.
import { refreshSite } from "@/lib/cache";
import { getCurrentProfile } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { supabaseAnonKey, supabaseUrl } from "@/lib/env";

const MAX = 2 * 1024 * 1024; // the import page sends parts of about 300 KB
const fail = (status: number, message: string) => Response.json({ message }, { status });

export async function POST(req: Request) {
  const profile = await getCurrentProfile();
  if (!profile || !profile.is_active || profile.role !== "admin") return fail(403, "Only admins can import market data. Sign in again.");

  // Same-site requests only (a page on another site can't post with your login).
  const origin = req.headers.get("origin");
  const hosts = [req.headers.get("host"), req.headers.get("x-forwarded-host"), new URL(req.url).host].filter(Boolean);
  let originHost = "";
  try { originHost = origin ? new URL(origin).host : ""; } catch {}
  if (!originHost || !hosts.includes(originHost)) return fail(403, "This request didn't come from the admin portal.");
  if (!(req.headers.get("content-type") ?? "").startsWith("application/json")) return fail(415, "Expected JSON.");
  if (Number(req.headers.get("content-length") ?? 0) > MAX) return fail(413, "This part is too large (over 2 MB). Reload the page and try again.");

  const body = await req.text();
  if (body.length > MAX) return fail(413, "This part is too large (over 2 MB). Reload the page and try again.");
  if (!body.startsWith("{")) return fail(400, "The data couldn't be read.");
  const prune = new URL(req.url).searchParams.get("prune") === "1";

  const supa = await serverClient();
  const { data: { session } } = await supa.auth.getSession();
  if (!session) return fail(403, "Your session has ended. Sign in again.");

  const res = await fetch(`${supabaseUrl()}/rest/v1/rpc/market_import`, {
    method: "POST",
    headers: {
      apikey: supabaseAnonKey(),
      Authorization: `Bearer ${session.access_token}`,
      "Content-Type": "application/json",
    },
    body: `{"payload":${body},"prune":${prune}}`,
  });
  const text = await res.text();
  if (!res.ok) {
    let message = "The import failed. Nothing was changed.";
    try { const j = JSON.parse(text); if (j?.message) message = `The import failed, nothing was changed: ${j.message}`; } catch {}
    return fail(400, message);
  }
  refreshSite(); // the import publishes to the website: show it straight away
  return new Response(text, { headers: { "content-type": "application/json" } });
}
