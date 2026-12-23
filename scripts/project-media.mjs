// Fills a project's photos, master plan and texts from a file in content/project-media/<slug>.json.
// Photos are downloaded from the developer's official site (listed in the file), shrunk to at
// most 2000 px as WebP, and uploaded to the `media` bucket under projects/<slug>/.
//
//   node scripts/project-media.mjs hyde-park creek-town      → the TEST copy (.env.test.local)
//   node scripts/project-media.mjs --all                      → every file, TEST copy
//   node scripts/project-media.mjs --live hyde-park           → the LIVE site (.env.local)
//   add --dry to only show what would change.
//
// On the test copy, a project that isn't there yet is copied from the live site first
// (read-only on live), with its developer, area and units, so it can be previewed.
// On live it never replaces real photos (only empty or placeholder ones) or texts that are already filled,
// unless --replace is given.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import { testEnv } from "./test-env.mjs";

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const LIVE = flag("--live"), DRY = flag("--dry"), REPLACE = flag("--replace");
const DIR = "content/project-media";
const slugs = flag("--all")
  ? fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5))
  : args.filter((a) => !a.startsWith("--"));
if (!slugs.length) { console.log("Name at least one project (file name in content/project-media), or --all."); process.exit(1); }

function readEnvFile(p) {
  const out = {};
  if (!fs.existsSync(p)) return out;
  for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
  return out;
}
const liveEnv = readEnvFile(".env.local");
const client = (e) => createClient(e.SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const live = client(liveEnv);
const target = LIVE ? live : client(testEnv());
const where = LIVE ? "LIVE site" : "test copy";

const isPlaceholder = (u) => !u || /picsum\.photos/.test(u);
const must = ({ data, error }, what) => { if (error) throw new Error(`${what}: ${error.message}`); return data; };

async function photo(src, file) {
  const s = typeof src === "string" ? { url: src } : src;
  const r = await fetch(s.url, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (!r.ok) throw new Error(`download failed (${r.status}): ${s.url}`);
  let img = sharp(Buffer.from(await r.arrayBuffer()), { limitInputPixels: false }).rotate();
  if (s.crop === "landscape-top") {
    const m = await img.metadata();
    img = img.extract({ left: 0, top: 0, width: m.width, height: Math.min(m.height, Math.round(m.width / 1.5)) });
    img = sharp(await img.toBuffer());
  }
  const buf = await img.resize(2000, 2000, { fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  const p = `projects/${file}.webp`;
  if (!DRY) must(await target.storage.from("media").upload(p, buf, { contentType: "image/webp", upsert: true }), "upload");
  return { path: p, kb: Math.round(buf.length / 1024) };
}

/** Test copy only: make sure the project (and its developer, area, units) exists there. */
async function copyFromLive(slug) {
  const have = must(await target.from("projects").select("id").eq("slug", slug).maybeSingle(), "read test");
  if (have) return have.id;
  const pr = must(await live.from("projects").select("*").eq("slug", slug).single(), `read live project ${slug}`);
  const ensure = async (table, id) => {
    if (!id) return null;
    const row = must(await live.from(table).select("*").eq("id", id).single(), `read live ${table}`);
    const found = must(await target.from(table).select("id").eq("slug", row.slug).maybeSingle(), `read test ${table}`);
    if (found) return found.id;
    if (!DRY) must(await target.from(table).insert(row), `copy ${table}`);
    return row.id;
  };
  const developer_id = await ensure("developers", pr.developer_id);
  const area_id = await ensure("areas", pr.area_id);
  const units = must(await live.from("project_units").select("*").eq("project_id", pr.id), "read live units");
  const plans = must(await live.from("project_payment_plans").select("*").eq("project_id", pr.id), "read live plans");
  if (!DRY) {
    must(await target.from("projects").insert({ ...pr, developer_id, area_id, market_key: null }), "copy project");
    if (units.length) must(await target.from("project_units").insert(units), "copy units");
    if (plans.length) must(await target.from("project_payment_plans").insert(plans), "copy payment plans");
  }
  console.log(`  copied from live: project, ${units.length} units, ${plans.length} payment plans`);
  return pr.id;
}

for (const slug of slugs) {
  const pack = JSON.parse(fs.readFileSync(path.join(DIR, `${slug}.json`), "utf8"));
  console.log(`\n${slug} → ${where}${DRY ? " (dry run, nothing saved)" : ""}`);
  if (!LIVE) await copyFromLive(slug);
  const pr = must(await target.from("projects").select("*").eq("slug", slug).single(), "read project");
  const change = {};

  const photosFree = REPLACE || (isPlaceholder(pr.cover_image_url) && (pr.gallery || []).every(isPlaceholder));
  if (!photosFree) console.log("  photos: kept (the project already has real photos; use --replace)");
  else {
    const cover = await photo(pack.cover, `${slug}/cover`);
    const gallery = [];
    for (const [i, g] of (pack.gallery || []).entries()) gallery.push(await photo(g, `${slug}/${i + 1}`));
    change.cover_image_url = cover.path;
    change.gallery = gallery.map((g) => g.path);
    const kb = cover.kb + gallery.reduce((a, g) => a + g.kb, 0);
    console.log(`  photos: cover + ${gallery.length} in the gallery (${kb} KB in all)`);
  }
  if (pack.master_plan && (REPLACE || !pr.master_plan_url)) {
    change.master_plan_url = (await photo(pack.master_plan, `${slug}/master-plan`)).path;
    console.log("  master plan: added");
  }
  for (const f of ["description", "amenities"]) {
    if (f === "description" && pack.keep_text) continue;
    for (const l of ["en", "ar"]) {
      const k = `${f}_${l}`;
      if (pack[k] && (REPLACE || !pr[k])) change[k] = pack[k];
    }
  }
  const texts = Object.keys(change).filter((k) => /_(en|ar)$/.test(k));
  console.log(`  texts: ${texts.length ? texts.join(", ") : "kept"}`);
  if (!DRY && Object.keys(change).length) must(await target.from("projects").update(change).eq("id", pr.id), "save project");
}
console.log(LIVE ? "\nDone. The live site shows the change within a few minutes (or after an admin save clears the cache)." : "\nDone.");
