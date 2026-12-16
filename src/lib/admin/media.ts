import "server-only";
import { serverClient } from "@/lib/supabase/server";

/** Where each uploaded file can be used, so we can warn before deleting one that's still in use. */
const USES: { table: string; label: string; name: string; cols: string[]; list?: string[] }[] = [
  { table: "projects", label: "Project", name: "name_en", cols: ["cover_image_url", "brochure_url", "master_plan_url"], list: ["gallery"] },
  { table: "developers", label: "Developer", name: "name_en", cols: ["logo_url"] },
  { table: "areas", label: "Area", name: "name_en", cols: ["image_url"] },
  { table: "team_members", label: "Team member", name: "name_en", cols: ["photo_url"] },
  { table: "master_plans", label: "Map master plan", name: "name", cols: ["image_path"] },
  { table: "site_settings", label: "Site settings", name: "id", cols: ["hero_image_url", "about_image_url"] },
];

export async function mediaUsage(): Promise<Map<string, string[]>> {
  const supa = await serverClient();
  const used = new Map<string, string[]>();
  const add = (path: unknown, where: string) => {
    if (typeof path !== "string" || !path || /^https?:/.test(path)) return;
    used.set(path, [...(used.get(path) ?? []), where]);
  };
  await Promise.all(USES.map(async (u) => {
    const { data } = await supa.from(u.table).select([u.name, ...u.cols, ...(u.list ?? [])].join(","));
    for (const row of (data ?? []) as any[]) {
      const where = u.table === "site_settings" ? u.label : `${u.label}: ${row[u.name]}`;
      u.cols.forEach((c) => add(row[c], where));
      (u.list ?? []).forEach((c) => (Array.isArray(row[c]) ? row[c] : []).forEach((p: unknown) => add(p, `${where} (gallery)`)));
    }
  }));
  return used;
}

export type MediaFile = { path: string; folder: string; size: number; created: string; type: string };

export async function listMedia(): Promise<MediaFile[]> {
  const supa = await serverClient();
  const bucket = supa.storage.from("media");
  const { data: top } = await bucket.list("", { limit: 1000 });
  const out: MediaFile[] = [];
  const push = (folder: string, f: any) => out.push({
    path: folder ? `${folder}/${f.name}` : f.name, folder: folder || "(top)",
    size: f.metadata?.size ?? 0, created: f.created_at ?? "", type: f.metadata?.mimetype ?? "",
  });
  await Promise.all((top ?? []).map(async (e: any) => {
    if (e.id) { push("", e); return; } // a file at the top level
    const { data } = await bucket.list(e.name, { limit: 1000, sortBy: { column: "created_at", order: "desc" } });
    (data ?? []).filter((f: any) => f.id && f.name !== ".emptyFolderPlaceholder").forEach((f: any) => push(e.name, f));
  }));
  return out.sort((a, b) => b.created.localeCompare(a.created));
}
