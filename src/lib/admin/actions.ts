"use server";
import { refreshSite } from "@/lib/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { RESOURCES, slugify, type Field } from "./resources";

type Supa = Awaited<ReturnType<typeof serverClient>>;

async function upload(supa: Supa, bucket: "media" | "documents", folder: string, file: File) {
  const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supa.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error(`Upload failed: ${error.message}`);
  return path;
}

const files = (form: FormData, name: string) =>
  form.getAll(name).filter((f): f is File => f instanceof File && f.size > 0);

async function readField(supa: Supa, resource: string, f: Field, form: FormData): Promise<[boolean, unknown]> {
  const raw = form.get(f.name);
  switch (f.type) {
    case "readonly":
      return [false, undefined];
    case "boolean":
      return [true, raw === "on"];
    case "number": {
      const s = String(raw ?? "").replace(/,/g, "").trim();
      // An empty order box keeps the current order (or the default 0 for a new item): the column can't be empty.
      if (s === "" && f.name === "sort_order") return [false, undefined];
      return [true, s === "" ? null : Number(s)];
    }
    case "ref":
    case "select":
      return [true, raw ? String(raw) : null];
    case "image":
    case "file": {
      const [file] = files(form, f.name);
      if (file) return [true, await upload(supa, "media", resource, file)];
      if (form.get(`${f.name}__remove`) === "on") return [true, ""];
      return [false, undefined];
    }
    case "images": {
      const keep = form.getAll(`${f.name}__keep`).map(String);
      const added = await Promise.all(files(form, f.name).map((x) => upload(supa, "media", resource, x)));
      return [true, [...keep, ...added]];
    }
    case "private-files": {
      const keep = form.getAll(`${f.name}__keep`).map((v) => JSON.parse(String(v)));
      const added = await Promise.all(
        files(form, f.name).map(async (x) => ({ name: x.name, path: await upload(supa, "documents", resource, x) })),
      );
      return [true, [...keep, ...added]];
    }
    default:
      return [true, String(raw ?? "").replace(/\r\n?/g, "\n").trim()];
  }
}

export async function saveRecord(resourceKey: string, id: string | null, returnTo: string, form: FormData) {
  await requireAdmin();
  const r = RESOURCES[resourceKey];
  if (!r) throw new Error("Unknown section");
  const supa = await serverClient();
  const idField = r.idField ?? "id";

  const payload: Record<string, unknown> = {};
  for (const f of r.fields) {
    const [include, value] = await readField(supa, r.key, f, form);
    if (include) payload[f.name] = value;
  }
  // "Set as cover" on a gallery photo: it becomes the cover, and the old cover takes its place.
  for (const f of r.fields) {
    const pick = String(form.get(`${f.name}__cover`) ?? "");
    if (f.type !== "images" || !f.cover || !pick || files(form, f.cover).length) continue;
    const old = String(form.get(`${f.name}__oldcover`) ?? "");
    const gallery = payload[f.name] as string[];
    if (!gallery.includes(pick)) continue;
    payload[f.name] = gallery.map((x) => (x === pick ? old : x)).filter(Boolean);
    payload[f.cover] = pick;
  }
  if (r.slugFrom && "slug" in payload && !payload.slug) {
    payload.slug = slugify(String(payload[r.slugFrom] ?? "")) || crypto.randomUUID().slice(0, 8);
  }

  let error;
  let newId = id;
  if (r.singleton) {
    ({ error } = await supa.from(r.table).update(payload).eq("id", 1));
  } else if (r.idField) {
    ({ error } = await supa.from(r.table).upsert({ ...payload, [idField]: id }));
  } else if (id) {
    ({ error } = await supa.from(r.table).update(payload).eq("id", id));
  } else {
    const res = await supa.from(r.table).insert(payload).select("id").single();
    error = res.error;
    newId = res.data?.id ?? null;
  }
  if (error) {
    const msg = error.code === "23505" ? "That web address (slug) is already used. Choose another." : error.message;
    redirect(`${returnTo}${returnTo.includes("?") ? "&" : "?"}error=${encodeURIComponent(msg)}`);
  }
  refreshSite();
  const target = !id && newId && !r.idField ? `/admin/${r.key}/${newId}` : returnTo;
  redirect(`${target}${target.includes("?") ? "&" : "?"}saved=1`);
}

export async function deleteRecord(resourceKey: string, id: string, form: FormData) {
  await requireAdmin();
  const r = RESOURCES[resourceKey];
  if (!r || !r.canDelete) throw new Error("Not allowed");
  if (form.get("confirm") !== "yes") redirect(`/admin/${r.key}/${id}?error=${encodeURIComponent("Tick the box to confirm deleting.")}`);
  const supa = await serverClient();
  const { error } = await supa.from(r.table).delete().eq("id", id);
  if (error) redirect(`/admin/${r.key}/${id}?error=${encodeURIComponent(error.message)}`);
  refreshSite();
  redirect(`/admin/${r.key}?deleted=1`);
}

/** Child rows edited inline on the project page (unit types, payment plans). */
const CHILD = {
  project_units: { text: ["type_en", "type_ar", "bedrooms"], num: ["size_from", "size_to", "price_from"], required: "type_en", anchor: "units" },
  project_payment_plans: { text: ["name_en", "name_ar", "note_en", "note_ar"], num: ["down_payment_pct", "years"], required: "name_en", anchor: "plans" },
} as const;

export async function saveChildRows(table: keyof typeof CHILD, projectId: string, form: FormData) {
  await requireAdmin();
  const spec = CHILD[table];
  if (!spec) throw new Error("Unknown section");
  const supa = await serverClient();
  const back = `/admin/projects/${projectId}`;
  const fail = (m: string) => redirect(`${back}?error=${encodeURIComponent(m)}#${spec.anchor}`);

  const ids = form.getAll("id").map(String);
  const keys = form.getAll("key").map(String);
  const hl = String(form.get("highlight") ?? "");
  const col = (c: string) => form.getAll(c).map((v) => String(v).trim());
  const text = Object.fromEntries(spec.text.map((c) => [c, col(c)]));
  const num = Object.fromEntries(spec.num.map((c) => [c, col(c)]));

  const toDelete = form.getAll("delete").map(String).filter(Boolean);
  if (toDelete.length) {
    const { error } = await supa.from(table).delete().in("id", toDelete).eq("project_id", projectId);
    if (error) fail(error.message);
  }
  for (let i = 0; i < ids.length; i++) {
    const row: Record<string, unknown> = { project_id: projectId, sort_order: (i + 1) * 10 };
    for (const c of spec.text) row[c] = text[c][i] ?? "";
    for (const c of spec.num) { const v = (num[c][i] ?? "").replace(/,/g, ""); row[c] = v === "" ? null : Number(v); }
    if (table === "project_payment_plans") row.is_highlighted = !!hl && keys[i] === hl;
    if (!row[spec.required]) continue; // empty new row: skip
    const { error } = ids[i]
      ? await supa.from(table).update(row).eq("id", ids[i]).eq("project_id", projectId)
      : await supa.from(table).insert(row);
    if (error) fail(error.message);
  }
  refreshSite();
  redirect(`${back}?saved=1#${spec.anchor}`);
}

/** Drag-to-reorder on a list: writes sort_order 10, 20, 30… (only rows that changed). */
export async function reorderRecords(resourceKey: string, ids: string[]): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const r = RESOURCES[resourceKey];
  if (!r?.sortable || !Array.isArray(ids) || ids.length > 500) return { ok: false, error: "Not allowed" };
  const supa = await serverClient();
  const { data, error } = await supa.from(r.table).select("id, sort_order").in("id", ids);
  if (error) return { ok: false, error: error.message };
  const current = new Map((data ?? []).map((x: any) => [x.id, x.sort_order]));
  const changes = ids.map((id, i) => [id, (i + 1) * 10] as const).filter(([id, n]) => current.has(id) && current.get(id) !== n);
  for (const [id, n] of changes) {
    const { error: e } = await supa.from(r.table).update({ sort_order: n }).eq("id", id);
    if (e) return { ok: false, error: e.message };
  }
  refreshSite();
  return { ok: true };
}

/** Media library: delete a file from the `media` bucket. Files still in use need a second tick. */
export async function deleteMedia(form: FormData) {
  await requireAdmin();
  const path = String(form.get("path") ?? "");
  const back = `/admin/media${form.get("back") ? `?${String(form.get("back"))}` : ""}`;
  const sep = back.includes("?") ? "&" : "?";
  if (!/^[\w-]+\/[\w.-]+$/.test(path) && !/^[\w.-]+$/.test(path)) redirect(`${back}${sep}error=${encodeURIComponent("Unknown file.")}`);
  const { mediaUsage } = await import("./media");
  const uses = (await mediaUsage()).get(path) ?? [];
  if (uses.length && form.get("force") !== "yes") {
    redirect(`${back}${sep}error=${encodeURIComponent(`Not deleted: this file is still used by ${uses.join(", ")}. Tick “Delete anyway” to remove it.`)}`);
  }
  const supa = await serverClient();
  const { error } = await supa.storage.from("media").remove([path]);
  if (error) redirect(`${back}${sep}error=${encodeURIComponent(error.message)}`);
  redirect(`${back}${sep}deleted=1`);
}

/* ---------------- user accounts ---------------- */

/** Phone numbers shown on proposals: digits, spaces, + ( ) - only. */
const cleanPhone = (v: FormDataEntryValue | null) => String(v ?? "").trim().replace(/[^0-9+() -]/g, "").slice(0, 40);

export async function createUser(form: FormData) {
  await requireAdmin();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const full_name = String(form.get("full_name") ?? "").trim();
  const phone = cleanPhone(form.get("phone"));
  const role = form.get("role") === "admin" ? "admin" : "member";
  if (!email || password.length < 8) redirect(`/admin/users?error=${encodeURIComponent("Enter an email and a password of at least 8 characters.")}`);

  const admin = adminClient();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name } });
  if (error || !data.user) redirect(`/admin/users?error=${encodeURIComponent(error?.message ?? "Could not create the account.")}`);
  const { error: e2 } = await admin.from("profiles").upsert({ id: data.user.id, email, full_name, phone, role, is_active: true });
  if (e2) redirect(`/admin/users?error=${encodeURIComponent(`The account was created, but its details were not saved: ${e2.message}`)}`);
  redirect(`/admin/users?saved=1`);
}

export async function updateUser(id: string, form: FormData) {
  const me = await requireAdmin();
  const admin = adminClient();
  const fail = (m: string) => redirect(`/admin/users?error=${encodeURIComponent(m)}`);
  const role = form.get("role") === "admin" ? "admin" : "member";
  const is_active = form.get("is_active") === "on";
  const password = String(form.get("password") ?? "");
  // Check everything first, so a refused change never leaves the rest half-saved.
  if (id === me.id && (!is_active || role !== "admin")) fail("You can't remove your own admin access.");
  if (password && password.length < 8) fail("New password must be at least 8 characters. Nothing was changed.");
  const { error } = await admin.from("profiles").update({ role, is_active, full_name: String(form.get("full_name") ?? "").trim(), phone: cleanPhone(form.get("phone")) }).eq("id", id);
  if (error) fail(error.message);
  // Disabled accounts are also blocked from signing in at all.
  const { error: e2 } = await admin.auth.admin.updateUserById(id, { ban_duration: is_active ? "none" : "876000h", ...(password ? { password } : {}) });
  if (e2) fail(`Details saved, but the sign-in change failed: ${e2.message}`);
  redirect(`/admin/users?saved=1`);
}

export async function signOut() {
  const supa = await serverClient();
  await supa.auth.signOut();
  redirect("/login");
}

/** The Active switch on Team accounts. Off also blocks signing in (banned in Auth), as in updateUser. */
export async function setUserActive(id: string, active: boolean): Promise<{ ok: boolean; error?: string }> {
  const me = await requireAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, error: "Unknown account" };
  if (id === me.id && !active) return { ok: false, error: "You can't switch off your own account." };
  const admin = adminClient();
  const { error } = await admin.from("profiles").update({ is_active: !!active }).eq("id", id);
  if (error) return { ok: false, error: error.message };
  const { error: e2 } = await admin.auth.admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" });
  if (e2) return { ok: false, error: `Saved, but the sign-in change failed: ${e2.message}` };
  return { ok: true };
}
