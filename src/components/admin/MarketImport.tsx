"use client";
// Admin → Market data import. Reads the Excel files in the browser, shows a
// preview (new / updated / removed projects and anything that couldn't be
// read), then sends the cleaned data to /admin/market-import/upload.
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ParsedFile, Warning } from "@/lib/market/normalize";

type Existing = { key: string; list_name: string };
type Result = { added: number; updated: number; removed: number; units: number };

const fmt = (n: number) => n.toLocaleString("en-US");
const money = (n: number | null) => (n == null ? "—" : n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 1 : 2)}M` : fmt(Math.round(n)));

export function MarketImport({ existing }: { existing: Existing[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"" | "reading" | "importing">("");
  const [error, setError] = useState("");
  const [files, setFiles] = useState<string[]>([]);
  const [parsed, setParsed] = useState<ParsedFile | null>(null);
  const [prune, setPrune] = useState(true);
  const [done, setDone] = useState<Result | null>(null);
  const [progress, setProgress] = useState("");

  async function read(list: FileList | null) {
    setError(""); setDone(null); setParsed(null);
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
    const added = parsed.projects.filter((p) => !have.has(p.key)).length;
    const removed = existing.filter((e) => lists.has(e.list_name) && !keys.has(e.key));
    return { added, updated: parsed.projects.length - added, removed };
  }, [parsed, existing]);

  async function upload() {
    if (!parsed) return;
    setBusy("importing"); setError("");
    // Sent in parts of about 300 KB, so no single request is large or slow for
    // the server. Every part is saved on its own; repeating an import is safe.
    const parts = split(parsed.projects, 300_000);
    const batch = crypto.randomUUID();
    const lists = [...new Set(parsed.projects.map((p) => p.list_name))];
    const keep_keys = parsed.projects.map((p) => p.key);
    const total: Result = { added: 0, updated: 0, removed: 0, units: 0 };
    let offset = 0;
    try {
      for (let i = 0; i < parts.length; i++) {
        setProgress(`${i + 1} of ${parts.length}`);
        const body = JSON.stringify({
          file_name: files.join(", "), batch, final: i === parts.length - 1, offset, lists, keep_keys, projects: parts[i],
        });
        let res: Response;
        try {
          res = await fetch(`/admin/market-import/upload?prune=${prune ? 1 : 0}`, {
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
        for (const k of ["added", "updated", "removed", "units"] as const) total[k] += Number(j[k] ?? 0);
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

  return (
    <div className="card mi">
      <label className="f">
        <span>Excel files (.xlsx); you can pick several at once</span>
        <input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" multiple
          disabled={!!busy} onChange={(e) => read(e.currentTarget.files)} />
      </label>
      {busy === "reading" && <p className="help busy" role="status">Reading the files…</p>}
      {error && <p className="notice err" role="alert">{error}</p>}
      {done && (
        <p className="notice" role="status">
          Imported: {fmt(done.added)} new, {fmt(done.updated)} updated, {fmt(done.removed)} removed projects · {fmt(done.units)} units.
          Partners see the new data now.
        </p>
      )}

      {parsed && diff && (
        <div className="mi-preview">
          <h2>Preview: nothing is saved yet</h2>
          <div className="grid">
            <div className="card stat"><b>{fmt(parsed.projects.length)}</b><span>projects</span></div>
            <div className="card stat"><b>{fmt(units)}</b><span>unit rows</span></div>
            <div className="card stat"><b>{fmt(diff.added)}</b><span>new</span></div>
            <div className="card stat"><b>{fmt(diff.updated)}</b><span>updated</span></div>
            <div className="card stat"><b>{fmt(parsed.projects.filter((p) => p.latitude == null).length)}</b><span>without map coordinates</span></div>
          </div>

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

          {diff.removed.length > 0 && (
            <label className="mi-prune">
              <input type="checkbox" checked={prune} onChange={(e) => setPrune(e.currentTarget.checked)} />
              <span>
                Remove {fmt(diff.removed.length)} project{diff.removed.length === 1 ? "" : "s"} that {diff.removed.length === 1 ? "is" : "are"} in the same lists but not in this file
                <small> ({diff.removed.slice(0, 6).map((r) => r.key.split("|").pop()).join(", ")}{diff.removed.length > 6 ? ", …" : ""})</small>
              </span>
            </label>
          )}

          <div className="actions">
            <button className="btn gold" type="button" onClick={upload} disabled={!!busy}>
              {busy === "importing" ? <><span className="spinner" aria-hidden="true" /> Importing… part {progress}</> : `Import ${fmt(parsed.projects.length)} projects`}
            </button>
            <button className="btn light" type="button" onClick={() => { setParsed(null); setError(""); }} disabled={!!busy}>Cancel</button>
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
