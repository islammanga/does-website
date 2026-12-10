"use server";
import { revalidatePath } from "next/cache";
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
      return [true, String(raw ?? "").trim()];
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
  revalidatePath("/", "layout");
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
  revalidatePath("/", "layout");
  redirect(`/admin/${r.key}?deleted=1`);
}

/* ---------------- user accounts ---------------- */

export async function createUser(form: FormData) {
  await requireAdmin();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const full_name = String(form.get("full_name") ?? "").trim();
  const role = form.get("role") === "admin" ? "admin" : "member";
  if (!email || password.length < 8) redirect(`/admin/users?error=${encodeURIComponent("Enter an email and a password of at least 8 characters.")}`);

  const admin = adminClient();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name } });
  if (error || !data.user) redirect(`/admin/users?error=${encodeURIComponent(error?.message ?? "Could not create the account.")}`);
  await admin.from("profiles").upsert({ id: data.user.id, email, full_name, role, is_active: true });
  redirect(`/admin/users?saved=1`);
}

export async function updateUser(id: string, form: FormData) {
  const me = await requireAdmin();
  const admin = adminClient();
  const role = form.get("role") === "admin" ? "admin" : "member";
  const is_active = form.get("is_active") === "on";
  if (id === me.id && (!is_active || role !== "admin")) {
    redirect(`/admin/users?error=${encodeURIComponent("You can't remove your own admin access.")}`);
  }
  await admin.from("profiles").update({ role, is_active, full_name: String(form.get("full_name") ?? "") }).eq("id", id);
  // Disabled accounts are also blocked from signing in at all.
  await admin.auth.admin.updateUserById(id, { ban_duration: is_active ? "none" : "876000h" });
  const password = String(form.get("password") ?? "");
  if (password) {
    if (password.length < 8) redirect(`/admin/users?error=${encodeURIComponent("New password must be at least 8 characters.")}`);
    await admin.auth.admin.updateUserById(id, { password });
  }
  redirect(`/admin/users?saved=1`);
}

export async function signOut() {
  const supa = await serverClient();
  await supa.auth.signOut();
  redirect("/login");
}
