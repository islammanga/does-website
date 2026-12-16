"use server";
// Admin → Map master plans: add a master plan image, save where it sits on the
// satellite map, delete it. Admins only (and the database checks again).
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentProfile, requireAdmin } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { corners } from "@/lib/geo/plan";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TYPES: Record<string, string> = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg" };
const back = (m: string) => redirect(`/admin/master-plans?error=${encodeURIComponent(m)}`);

/** New master plan: the image (already resized in the browser) and the project it belongs to.
 *  It starts at the project's location, about 800 m wide; the admin then lines it up. */
export async function createPlan(form: FormData) {
  await requireAdmin();
  const supa = await serverClient();
  const link = String(form.get("link") ?? "");
  const [kind, id] = link.split(":");
  if (!(kind === "p" || kind === "m") || !UUID.test(id ?? "")) back("Choose the project this master plan belongs to.");
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) back("Choose the master plan image.");
  const img = file as File;
  const ext = TYPES[img.type];
  if (!ext) back("Use a JPG, PNG or WebP image. For a PDF, take a screenshot of the plan page first.");
  if (img.size > 9.5 * 1024 * 1024) back("The image is too large (over 9.5 MB) even after resizing. Try a JPG.");
  const w = Math.round(Number(form.get("width"))), h = Math.round(Number(form.get("height")));
  if (!(w >= 16 && w <= 8192 && h >= 16 && h <= 8192)) back("The image size couldn't be read. Try another file.");

  // Where to start: the project's own map location, if it has one.
  const { data: place } = kind === "p"
    ? await supa.from("projects").select("name_en, latitude, longitude").eq("id", id).maybeSingle()
    : await supa.from("market_projects").select("name, latitude, longitude, project_id").eq("id", id).maybeSingle();
  if (!place) back("That project no longer exists.");
  const lat = Number(place!.latitude) || 30.0444, lng = Number(place!.longitude) || 31.2357;
  const widthM = 800, heightM = Math.max(20, Math.round((800 * h) / w));
  const placement = { lat, lng, widthM, heightM, rotation: 0 };

  const path = `master-plans/${crypto.randomUUID()}.${ext}`;
  const { error: upErr } = await supa.storage.from("media").upload(path, img, { contentType: img.type, upsert: false });
  if (upErr) back(`Upload failed: ${upErr.message}`);

  const name = String(form.get("name") ?? "").trim().slice(0, 120) || String((place as any).name_en ?? (place as any).name ?? "");
  const { data: row, error } = await supa.from("master_plans").insert({
    project_id: kind === "p" ? id : (place as any).project_id ?? null,
    market_project_id: kind === "m" ? id : null,
    name, image_path: path, image_width: w, image_height: h,
    center_lat: lat, center_lng: lng, width_m: widthM, height_m: heightM, rotation: 0,
    corners: corners(placement), is_published: false,
  }).select("id").single();
  if (error || !row) {
    await supa.storage.from("media").remove([path]);
    back(`Could not save: ${error?.message ?? "unknown error"}`);
  }
  redirect(`/admin/master-plans/${row!.id}?new=1`);
}

export type PlacementInput = { lat: number; lng: number; widthM: number; heightM: number; rotation: number; opacity: number; name: string; published: boolean };

/** Save where the plan sits (from the alignment screen). */
export async function savePlacement(id: string, v: PlacementInput): Promise<{ ok: boolean; error?: string }> {
  // Don't redirect here: that would throw away the placement on the screen.
  const me = await getCurrentProfile();
  if (!me || !me.is_active || me.role !== "admin") return { ok: false, error: "You're signed out (or not an admin). Sign in again in a new tab, then press Save here — your changes are still on this page." };
  if (!UUID.test(id)) return { ok: false, error: "Unknown master plan." };
  const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : NaN);
  const lat = n(v.lat), lng = n(v.lng), widthM = n(v.widthM), heightM = n(v.heightM), opacity = n(v.opacity);
  let rotation = n(v.rotation);
  if (!(lat > 20 && lat < 33 && lng > 24 && lng < 38)) return { ok: false, error: "The plan has been moved outside Egypt." };
  if (!(widthM >= 20 && widthM <= 50000 && heightM >= 20 && heightM <= 50000)) return { ok: false, error: "The plan is too small or too large." };
  if (!(opacity >= 0.2 && opacity <= 1)) return { ok: false, error: "Opacity must be between 20% and 100%." };
  if (!Number.isFinite(rotation)) return { ok: false, error: "Bad rotation." };
  rotation = ((((rotation + 180) % 360) + 360) % 360) - 180; // keep it between -180 and 180
  const r = (x: number, d: number) => Math.round(x * 10 ** d) / 10 ** d;
  const p = { lat: r(lat, 7), lng: r(lng, 7), widthM: r(widthM, 2), heightM: r(heightM, 2), rotation: r(rotation, 3) };
  const supa = await serverClient();
  const { error } = await supa.from("master_plans").update({
    center_lat: p.lat, center_lng: p.lng, width_m: p.widthM, height_m: p.heightM, rotation: p.rotation,
    corners: corners(p), opacity: r(opacity, 2), name: String(v.name ?? "").trim().slice(0, 120), is_published: !!v.published,
  }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deletePlan(id: string, form: FormData) {
  await requireAdmin();
  if (!UUID.test(id)) back("Unknown master plan.");
  if (form.get("confirm") !== "yes") redirect(`/admin/master-plans/${id}?error=${encodeURIComponent("Tick the box to confirm deleting.")}`);
  const supa = await serverClient();
  const { data } = await supa.from("master_plans").select("image_path").eq("id", id).maybeSingle();
  const { error } = await supa.from("master_plans").delete().eq("id", id);
  if (error) redirect(`/admin/master-plans/${id}?error=${encodeURIComponent(error.message)}`);
  if (data?.image_path) await supa.storage.from("media").remove([data.image_path]);
  revalidatePath("/", "layout");
  redirect("/admin/master-plans?deleted=1");
}
