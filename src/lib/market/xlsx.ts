// A small .xlsx reader for the browser. An .xlsx file is a zip of XML files;
// the browser can unzip (DecompressionStream) and parse XML (DOMParser) on its
// own, so no spreadsheet library is needed and nothing is added to the Worker.
// Only what the market-map import needs: cell values, sheet names and merged
// cells (merged cells are copied into every cell they cover).

export type Cell = string | number | null;
export type Sheet = { name: string; rows: Cell[][] };

type Entry = { name: string; method: number; size: number; offset: number };

function zipEntries(buf: ArrayBuffer): Map<string, Entry> {
  const v = new DataView(buf);
  let eocd = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("This is not an Excel (.xlsx) file.");
  const count = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  const out = new Map<string, Entry>();
  for (let i = 0; i < count; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error("The Excel file is damaged.");
    const method = v.getUint16(p + 10, true);
    const size = v.getUint32(p + 20, true);
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    const offset = v.getUint32(p + 42, true);
    const name = dec.decode(new Uint8Array(buf, p + 46, nameLen));
    out.set(name, { name, method, size, offset });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

async function unzip(buf: ArrayBuffer, e: Entry): Promise<string> {
  const v = new DataView(buf);
  const start = e.offset + 30 + v.getUint16(e.offset + 26, true) + v.getUint16(e.offset + 28, true);
  const raw = new Uint8Array(buf, start, e.size);
  if (e.method === 0) return new TextDecoder().decode(raw);
  if (e.method !== 8) throw new Error("The Excel file uses an unsupported compression.");
  const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return await new Response(stream).text();
}

const xml = (s: string) => new DOMParser().parseFromString(s, "application/xml");
const kids = (n: Element | Document, tag: string) => Array.from(n.getElementsByTagName(tag));

function colIndex(ref: string) {
  let n = 0;
  for (const ch of ref) {
    const c = ch.charCodeAt(0);
    if (c < 65 || c > 90) break;
    n = n * 26 + (c - 64);
  }
  return n - 1;
}
function rowIndex(ref: string) { return parseInt(ref.replace(/^[A-Z]+/, ""), 10) - 1; }

// Built-in Excel number formats that are dates.
const DATE_IDS = new Set([14, 15, 16, 17, 22, 27, 30, 36, 50, 57]);
function serialToDate(n: number) {
  const d = new Date(Math.round((n - 25569) * 86400000));
  return d.toISOString().slice(0, 10);
}

function text(n: Element) {
  // Rich text: join every <t>, but skip phonetic hints (<rPh>).
  return kids(n, "t").filter((t) => t.parentElement?.tagName !== "rPh").map((t) => t.textContent ?? "").join("");
}

export async function readXlsx(buf: ArrayBuffer): Promise<Sheet[]> {
  const files = zipEntries(buf);
  const get = async (name: string) => { const e = files.get(name); return e ? unzip(buf, e) : ""; };

  const shared = kids(xml(await get("xl/sharedStrings.xml")), "si").map(text);

  // Which cell styles are dates.
  const dateStyle: boolean[] = [];
  const styles = await get("xl/styles.xml");
  if (styles) {
    const doc = xml(styles);
    const custom = new Map<number, string>();
    for (const f of kids(doc, "numFmt")) custom.set(Number(f.getAttribute("numFmtId")), f.getAttribute("formatCode") ?? "");
    const xfs = kids(doc, "cellXfs")[0];
    if (xfs) for (const x of kids(xfs, "xf")) {
      const id = Number(x.getAttribute("numFmtId") ?? 0);
      const code = (custom.get(id) ?? "").replace(/\[[^\]]*\]|"[^"]*"/g, "").toLowerCase();
      dateStyle.push(DATE_IDS.has(id) || (/[dy]/.test(code) && !/[#0]/.test(code)));
    }
  }

  const wb = xml(await get("xl/workbook.xml"));
  const rels = new Map<string, string>();
  for (const r of kids(xml(await get("xl/_rels/workbook.xml.rels")), "Relationship")) {
    const t = r.getAttribute("Target") ?? "";
    rels.set(r.getAttribute("Id") ?? "", t.startsWith("/") ? t.slice(1) : `xl/${t}`);
  }

  const sheets: Sheet[] = [];
  for (const s of kids(wb, "sheet")) {
    if (s.getAttribute("state") === "hidden" || s.getAttribute("state") === "veryHidden") continue;
    const rid = s.getAttribute("r:id") ?? s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") ?? "";
    const path = rels.get(rid);
    if (!path) continue;
    const doc = xml(await get(path));
    const rows: Cell[][] = [];
    for (const c of kids(doc, "c")) {
      const ref = c.getAttribute("r");
      if (!ref) continue;
      const t = c.getAttribute("t");
      const vEl = kids(c, "v")[0];
      let val: Cell = null;
      if (t === "s") val = vEl ? shared[Number(vEl.textContent)] ?? null : null;
      else if (t === "inlineStr") val = text(c);
      else if (t === "str" || t === "e") val = vEl?.textContent ?? null;
      else if (t === "b") val = vEl ? (vEl.textContent === "1" ? "TRUE" : "FALSE") : null;
      else if (vEl && vEl.textContent !== "") {
        const n = Number(vEl.textContent);
        val = Number.isFinite(n) ? (dateStyle[Number(c.getAttribute("s") ?? 0)] && n > 20000 && n < 80000 ? serialToDate(n) : n) : vEl.textContent;
      }
      if (val === null || val === "") continue;
      const r = rowIndex(ref), col = colIndex(ref);
      (rows[r] ??= [])[col] = val;
    }
    // Copy each merged cell's value into every cell it covers.
    for (const m of kids(doc, "mergeCell")) {
      const [a, b] = (m.getAttribute("ref") ?? "").split(":");
      if (!a || !b) continue;
      const r0 = rowIndex(a), r1 = rowIndex(b), c0 = colIndex(a), c1 = colIndex(b);
      const v = rows[r0]?.[c0] ?? null;
      if (v === null || (r1 - r0 + 1) * (c1 - c0 + 1) > 200000) continue;
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) (rows[r] ??= [])[c] = v;
    }
    for (let i = 0; i < rows.length; i++) rows[i] = Array.from(rows[i] ?? [], (x) => x ?? null);
    sheets.push({ name: s.getAttribute("name") ?? "Sheet", rows });
  }
  return sheets;
}
