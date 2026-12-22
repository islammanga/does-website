"use client";
// Admin → Market data import. Reads the Excel files in the browser, shows a
// preview (new / updated / removed projects and anything that couldn't be
// read), then sends the cleaned data to /admin/market-import/upload.
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ParsedFile, Warning } from "@/lib/market/normalize";
import { Ic } from "./PortalIcons";
import { computeChanges, type ChangeKind, type UnitLite } from "@/lib/market/changes";
import { currentUnits } from "@/lib/admin/market-actions";

type Existing = { key: string; list_name: string; destination: string };
type Result = { added: number; updated: number; removed: number; units: number; sold: number; price_changes: number; site_new: number; site_updated: number; site_hidden: number };
/** What a re-import may remove: only the areas in the file (default), the whole lists, or nothing. */
type Scope = "areas" | "lists" | "none";
const areaKey = (list: string, destination: string) => `${list}|${destination}`.toLowerCase();

const fmt = (n: number) => n.toLocaleString("en-US");
const money = (n: number | null) => (n == null ? "—" : n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 1 : 2)}M` : fmt(Math.round(n)));

export function MarketImport({ existing }: { existing: Existing[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"" | "reading" | "importing">("");
  const [error, setError] = useState("");
  const [files, setFiles] = useState<string[]>([]);
  const [parsed, setParsed] = useState<ParsedFile | null>(null);
  const [scope, setScope] = useState<Scope>("areas");
  const [done, setDone] = useState<Result | null>(null);
  const [progress, setProgress] = useState("");
  const [before, setBefore] = useState<Record<string, UnitLite[]> | null>(null);
  const [beforeErr, setBeforeErr] = useState("");
  const [show, setShow] = useState<ChangeKind | "all">("all");
  const [many, setMany] = useState(false);

  async function read(list: FileList | null) {
    setError(""); setDone(null); setParsed(null); setBefore(null); setBeforeErr(""); setShow("all"); setMany(false);
    if (!list?.length) return;
    setBusy("reading");
    try {
      const [{ readXlsx }, { parseWorkbook }] = await Promise.all([import("@/lib/market/xlsx"), import("@/lib/market/normalize")]);
      const sheets = [];
      for (const f of Array.from(list)) {
        if (!/\.xlsx$/i.test(f.name)) throw new Error(`"${f.name}" isn't an .xlsx file. In Excel, use File → Save As → Excel Workbook (.xlsx).`);
        sheets.push(...(await readXlsx(await f.arrayBuffer())));
      }
      const result = parseWorkbook(sheets);
      if (!result.projects.length) throw new Error("No projects were found. The sheet needs a header row with \"Project\" and \"Unit Type\" columns.");
      setFiles(Array.from(list).map((f) => f.name));
      // The units on the site now, for the projects in the file and the others in the same lists, to show what changes.
      const lists = new Set(result.projects.map((p) => p.list_name));
      const keys = [...new Set([...result.projects.map((p) => p.key), ...existing.filter((e) => lists.has(e.list_name)).map((e) => e.key)])];
      const cur = await currentUnits(keys).catch(() => ({ ok: false as const, error: "connection" }));
      if (cur.ok && cur.units) setBefore(cur.units);
      else setBeforeErr("The current prices couldn't be loaded, so unit changes can't be shown. You can still import.");
      setParsed(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The file couldn't be read.");
    } finally {
      setBusy("");
    }
  }

  const diff = useMemo(() => {
    if (!parsed) return null;
    const have = new Set(existing.map((e) => e.key));
    const keys = new Set(parsed.projects.map((p) => p.key));
    const lists = new Set(parsed.projects.map((p) => p.list_name));
    const areas = new Set(parsed.projects.map((p) => areaKey(p.list_name, p.destination)));
    const added = parsed.projects.filter((p) => !have.has(p.key)).length;
    const inScope = (e: Existing) => scope === "areas" ? areas.has(areaKey(e.list_name, e.destination)) : scope === "lists" ? lists.has(e.list_name) : false;
    const removed = existing.filter((e) => inScope(e) && !keys.has(e.key));
    // Areas in the file, e.g. "Residential Projects - New Capital": R7 (29), R8 (41)
    const byList = new Map<string, Map<string, number>>();
    for (const p of parsed.projects) {
      const m = byList.get(p.list_name) ?? new Map<string, number>();
      m.set(p.destination || "(no destination)", (m.get(p.destination || "(no destination)") ?? 0) + 1);
      byList.set(p.list_name, m);
    }
    const untouched = new Set(existing.filter((e) => lists.has(e.list_name) && !areas.has(areaKey(e.list_name, e.destination))).map((e) => e.destination));
    return { added, updated: parsed.projects.length - added, removed, byList, untouched: [...untouched].sort(), areas: [...areas] };
  }, [parsed, existing, scope]);

  const changes = useMemo(() => (parsed && diff && before
    ? computeChanges(parsed.projects, before, diff.removed.map((r) => ({ key: r.key, name: r.key.split("|").pop() ?? r.key })))
    : null), [parsed, diff, before]);

  async function upload() {
    if (!parsed) return;
    setBusy("importing"); setError("");
    // Sent in parts of about 300 KB, so no single request is large or slow for
    // the server. Every part is saved on its own; repeating an import is safe.
    const parts = split(parsed.projects, 300_000);
    const batch = crypto.randomUUID();
    const lists = [...new Set(parsed.projects.map((p) => p.list_name))];
    const keep_keys = parsed.projects.map((p) => p.key);
    const areas = scope === "areas" ? [...new Set(parsed.projects.map((p) => areaKey(p.list_name, p.destination)))] : undefined;
    const total: Result = { added: 0, updated: 0, removed: 0, units: 0, sold: 0, price_changes: 0, site_new: 0, site_updated: 0, site_hidden: 0 };
    let offset = 0;
    try {
      for (let i = 0; i < parts.length; i++) {
        setProgress(`${i + 1} of ${parts.length}`);
        const body = JSON.stringify({
          file_name: files.join(", "), batch, final: i === parts.length - 1, offset, lists, keep_keys, areas, projects: parts[i],
        });
        let res: Response;
        try {
          res = await fetch(`/admin/market-import/upload?prune=${scope === "none" ? 0 : 1}`, {
            method: "POST", headers: { "content-type": "application/json" }, body,
          });
        } catch {
          throw new Error(stopped(i, "The connection dropped."));
        }
        // Signed out: the middleware sends the request to the login page instead.
        if (res.redirected) throw new Error(stopped(i, "Your session has ended. Sign in again in a new tab, then click Import again."));
        const isJson = (res.headers.get("content-type") ?? "").includes("json");
        const j = isJson ? await res.json().catch(() => null) : null;
        if (!res.ok || !j) throw new Error(stopped(i, j?.message ?? `The server answered with error ${res.status}.`));
        for (const k of Object.keys(total) as (keyof Result)[]) total[k] += Number(j[k] ?? 0);
        offset += parts[i].length;
      }
      setDone(total);
      setParsed(null);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The import failed.");
    } finally {
      setBusy(""); setProgress("");
    }
  }

  function stopped(i: number, why: string) {
    return i === 0
      ? `${why} Nothing was changed.`
      : `${why} Parts 1–${i} were saved; the rest were not. Click Import again to finish (repeating is safe).`;
  }

  const units = parsed?.projects.reduce((n, p) => n + p.units.length, 0) ?? 0;
  const groups = parsed ? groupWarnings(parsed.warnings) : [];

  const step = done ? 3 : parsed ? 2 : 1;
  const steps = ["Upload the sheet", "Check what changes", "Apply"];
  return (
    <div className="mi">
      <ol className="mi-steps" aria-label="Steps">
        {steps.map((t, i) => (
          <li key={t} className={i + 1 < step ? "done" : i + 1 === step ? "now" : undefined} aria-current={i + 1 === step ? "step" : undefined}>
            <span className="mi-n" aria-hidden="true">{i + 1 < step ? <Ic.check /> : i + 1}</span>{t}
          </li>
        ))}
      </ol>
      {parsed && (
        <div className="mi-file">
          <span className="ov-ic"><Ic.doc /></span>
          <p><b>{files.join(", ")}</b><small>{fmt(parsed.lists.length)} {parsed.lists.length === 1 ? "list" : "lists"} · {fmt(parsed.projects.length)} projects · {fmt(units)} unit rows</small></p>
        </div>
      )}
      <label className={`mi-drop${parsed ? " small" : ""}`}>
        <Ic.upload />
        <span><b>{parsed ? "Choose another file" : "Choose the Excel price sheets"}</b><small>.xlsx files; you can pick several at once</small></span>
        <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" multiple
          disabled={!!busy} onChange={(e) => read(e.currentTarget.files)} />
      </label>
      {busy === "reading" && <p className="help busy" role="status">Reading the files…</p>}
      {error && <p className="notice err" role="alert">{error}</p>}
      {done && (
        <p className="notice" role="status">
          Imported: {fmt(done.added)} new, {fmt(done.updated)} updated, {fmt(done.removed)} removed projects · {fmt(done.units)} units
          · {fmt(done.price_changes)} price {done.price_changes === 1 ? "change" : "changes"} · {fmt(done.sold)} sold out.
          Partners see the new data now. Website: {fmt(done.site_updated)} project pages updated
          {done.site_new ? `, ${fmt(done.site_new)} new` : ""}{done.site_hidden ? `, ${fmt(done.site_hidden)} hidden (no longer in the files)` : ""}. Wrong file? Undo it under Recent imports (for 24 hours).
        </p>
      )}

      {parsed && diff && (
        <div className="mi-preview card">
          <h2>Check what changes <small>Nothing is saved until you press Import.</small></h2>
          {changes ? (
            <>
              <div className="ad-stats mi-stats mi-kinds" role="group" aria-label="Show changes">
                {([
                  ["all", "All changes", changes.counts.all, `in ${fmt(changes.projects)} ${changes.projects === 1 ? "project" : "projects"}`],
                  ["new", "New units", changes.counts.new, "added to the market"],
                  ["up", "Price up", changes.counts.up, changes.counts.up + changes.counts.down ? `average ${changes.avgMove >= 0 ? "+" : ""}${(changes.avgMove * 100).toFixed(1)}%` : "no price moves"],
                  ["down", "Price down", changes.counts.down, "lower than now"],
                  ["sold", "Sold out", changes.counts.sold, "no longer in the sheet"],
                ] as const).map(([k, l, n, sub]) => (
                  <button key={k} type="button" className={`mi-kind k-${k}`} aria-pressed={show === k} onClick={() => { setShow(k); setMany(false); }}>
                    <span className="lbl">{l}</span><b>{fmt(n)}</b><small>{sub}</small>
                  </button>
                ))}
              </div>
              <ChangeTable rows={show === "all" ? changes.rows : changes.rows.filter((r) => r.kind === show)} many={many} onMore={() => setMany(true)} />
            </>
          ) : beforeErr ? <p className="notice err">{beforeErr}</p> : null}
          <p className="help mi-proj">
            Projects: {fmt(parsed.projects.length)} in the file ({fmt(units)} unit rows) · {fmt(diff.added)} new · {fmt(diff.updated)} updated
            {diff.removed.length ? ` · ${fmt(diff.removed.length)} leave the site` : ""}
          </p>
          {parsed.projects.some((p) => p.latitude == null) && (
            <p className="help">{fmt(parsed.projects.filter((p) => p.latitude == null).length)} projects have no map coordinates in the file. Use <b>Find map locations</b> after importing.</p>
          )}

          <div className="scroll">
            <table>
              <thead><tr><th scope="col">List (title row)</th><th scope="col">Sheet</th><th scope="col">Projects</th><th scope="col">Units</th></tr></thead>
              <tbody>
                {parsed.lists.map((l) => (
                  <tr key={l.sheet + l.name}><td>{l.name}</td><td>{l.sheet}</td><td>{fmt(parsed.projects.filter((p) => p.list_name === l.name).length)}</td><td>{fmt(l.units)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          {parsed.skippedSheets.length > 0 && (
            <p className="notice">Skipped sheets (no &ldquo;Project&rdquo; and &ldquo;Unit Type&rdquo; columns): {parsed.skippedSheets.join(", ")}</p>
          )}

          {groups.length > 0 && (
            <details className="mi-warn">
              <summary>{fmt(parsed.warnings.length)} things to check in the file</summary>
              <ul>
                {groups.map((g) => (
                  <li key={g.label}><b>{g.label}</b>{g.items.slice(0, 30).map((w, i) => (
                    <div key={i}>{w.project}{w.row ? ` (row ${w.row})` : ""}: {w.message}</div>
                  ))}{g.items.length > 30 && <div>…and {g.items.length - 30} more</div>}</li>
                ))}
              </ul>
            </details>
          )}

          <details className="mi-sample">
            <summary>First 15 projects as they will appear</summary>
            <div className="scroll">
              <table>
                <thead><tr><th scope="col">Project</th><th scope="col">Developer</th><th scope="col">Area</th><th scope="col">Units</th><th scope="col">Price</th><th scope="col">Payment plan</th></tr></thead>
                <tbody>
                  {parsed.projects.slice(0, 15).map((p) => {
                    const prices = p.units.flatMap((u) => [u.price_from, u.price_to]).filter((x): x is number => x != null);
                    return (
                      <tr key={p.key}>
                        <td>{p.name}</td><td>{p.developer}</td><td>{[p.region, p.destination].filter(Boolean).join(" · ")}</td>
                        <td>{p.units.length}</td>
                        <td style={{ whiteSpace: "nowrap" }}>{prices.length ? `${money(Math.min(...prices))} – ${money(Math.max(...prices))}` : "—"}</td>
                        <td>{p.payment_plan.slice(0, 80)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </details>

          <div className="mi-areas">
            <h3>Areas in this file</h3>
            <ul>
              {[...diff.byList].map(([list, m]) => (
                <li key={list}><b>{list}</b>: {[...m].map(([d, n]) => `${d} (${fmt(n)})`).join(", ")}</li>
              ))}
            </ul>
            <fieldset className="mi-scope">
              <legend>Projects that are on the site but not in this file</legend>
              <label><input type="radio" name="scope" checked={scope === "areas"} onChange={() => setScope("areas")} />
                <span><b>Update only the areas in this file</b> (recommended). In these areas, projects missing from the file are removed.
                  {diff.untouched.length > 0 && <small> Not touched: {diff.untouched.slice(0, 10).join(", ")}{diff.untouched.length > 10 ? ", …" : ""}.</small>}</span></label>
              <label><input type="radio" name="scope" checked={scope === "lists"} onChange={() => setScope("lists")} />
                <span><b>Replace the whole list.</b> Use when the file has every area of the list.</span></label>
              <label><input type="radio" name="scope" checked={scope === "none"} onChange={() => setScope("none")} />
                <span><b>Only add and update.</b> Nothing is removed.</span></label>
            </fieldset>
            {diff.removed.length > 0 ? (
              <p className="notice err">
                {fmt(diff.removed.length)} project{diff.removed.length === 1 ? "" : "s"} will be removed (and hidden on the website):{" "}
                {diff.removed.slice(0, 8).map((r) => r.key.split("|").pop()).join(", ")}{diff.removed.length > 8 ? ", …" : ""}
              </p>
            ) : <p className="help">Nothing will be removed.</p>}
          </div>

          <div className="actions mi-apply">
            <button className="btn gold" type="button" onClick={upload} disabled={!!busy}>
              {busy === "importing" ? <><span className="spinner" aria-hidden="true" /> Importing… part {progress}</> : `Import ${fmt(parsed.projects.length)} projects`}
            </button>
            <button className="btn light" type="button" onClick={() => { setParsed(null); setError(""); }} disabled={!!busy}>Cancel</button>
            <p className="help">Nothing changes until you press Import. Repeating an import is safe, and you can undo it for 24 hours.</p>
          </div>
        </div>
      )}
    </div>
  );
}

function groupWarnings(ws: Warning[]) {
  const map = new Map<string, Warning[]>();
  for (const w of ws) {
    const label = /no unit rows/.test(w.message) ? "Left out: no units" : /isn't a number/.test(w.message) ? "Prices that couldn't be read"
      : /millions/.test(w.message) ? "Prices read as millions" : "Other";
    map.set(label, [...(map.get(label) ?? []), w]);
  }
  return [...map].map(([label, items]) => ({ label, items }));
}

/** Splits the projects into parts of at most `max` characters of JSON (at least one project each). */
function split<T>(items: T[], max: number): T[][] {
  const out: T[][] = [];
  let cur: T[] = [], size = 0;
  for (const it of items) {
    const n = JSON.stringify(it).length;
    if (cur.length && size + n > max) { out.push(cur); cur = []; size = 0; }
    cur.push(it); size += n;
  }
  if (cur.length) out.push(cur);
  return out;
}

const KIND: Record<ChangeKind, string> = { new: "New unit", up: "Price up", down: "Price down", sold: "Sold out" };
const egp = (n: number | null) => (n == null ? "—" : `EGP ${fmt(Math.round(n))}`);

function ChangeTable({ rows, many, onMore }: { rows: ReturnType<typeof computeChanges>["rows"]; many: boolean; onMore: () => void }) {
  if (!rows.length) return <p className="help mi-none">No unit changes of this kind.</p>;
  const list = many ? rows : rows.slice(0, 20);
  return (
    <div className="apl-card mi-changes">
      <div className="scroll">
        <table className="apl-table">
          <thead><tr><th scope="col">Change</th><th scope="col">Project</th><th scope="col">Unit</th><th scope="col">Was</th><th scope="col">Now</th><th scope="col" className="end">Difference</th></tr></thead>
          <tbody>
            {list.map((r, i) => {
              const d = r.was != null && r.now != null ? r.now - r.was : null;
              return (
                <tr key={i}>
                  <td><span className={`mi-tag k-${r.kind}`}>{KIND[r.kind]}</span></td>
                  <td className="mi-pn">{r.project}</td>
                  <td><b className="mi-u">{r.unit}</b><small className="mi-us">{[r.beds != null ? `${r.beds} bed` : "", r.size != null ? `${fmt(Math.round(r.size))} m²` : ""].filter(Boolean).join(" · ")}</small></td>
                  <td className="nowrap mi-was">{r.kind === "new" ? "—" : egp(r.was)}</td>
                  <td className="nowrap"><b>{r.kind === "sold" ? "Sold" : egp(r.now)}</b></td>
                  <td className={`nowrap end mi-d ${d == null ? "" : d > 0 ? "up" : "down"}`}>
                    {r.kind === "new" ? "New" : d == null ? "—" : `${d > 0 ? "+" : "−"}EGP ${fmt(Math.abs(Math.round(d)))} · ${d > 0 ? "+" : "−"}${Math.abs((d / r.was!) * 100).toFixed(1)}%`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="apl-foot">
        <p className="help">Showing {fmt(list.length)} of {fmt(rows.length)} · units no longer in the sheet are kept as sold, not deleted</p>
        {!many && rows.length > list.length && <button type="button" className="btn light sm" onClick={onMore}>Show all</button>}
      </div>
    </div>
  );
}
