// Turns the market-map Excel sheets (title row, header row, one block per
// project, one row per unit) into clean projects and units for import.
// Pure functions: no browser or server APIs, so it can be tested anywhere.
import type { Cell, Sheet } from "./xlsx";

export type MarketUnit = {
  phase: string; unit_type: string; category: string; bedrooms: number | null;
  land_from: number | null; land_to: number | null; bua_from: number | null; bua_to: number | null;
  garden_from: number | null; garden_to: number | null; price_from: number | null; price_to: number | null;
  ppm_from: number | null; ppm_to: number | null;
  finishing: string; delivery: string; payment_plan: string; cash_discount: string;
};

export type MarketProject = {
  key: string; list_name: string; region: string; destination: string; developer: string; name: string;
  status: "ready" | "under_construction"; phases: string; map_url: string;
  latitude: number | null; longitude: number | null;
  finishing: string; delivery: string; payment_plan: string; cash_discount: string; maintenance: string;
  club_fees: string; parking_fees: string; company_profile: string; project_area: string; unit_kinds: string;
  facilities: string; consultant: string; land_allocation: string; ministerial_decree: string; launches: string;
  units: MarketUnit[];
};

export type Warning = { sheet: string; row: number; project: string; message: string };
export type ParsedFile = {
  projects: MarketProject[];
  lists: { name: string; sheet: string; projects: number; units: number }[];
  warnings: Warning[];
  skippedSheets: string[];
};

type Field =
  | "destination" | "developer" | "name" | "map_url" | "phase" | "unit_type" | "bedrooms"
  | "land_from" | "land_to" | "bua_from" | "bua_to" | "garden_from" | "garden_to"
  | "price_from" | "price_to" | "ppm" | "finishing" | "delivery" | "payment_plan" | "cash_discount"
  | "maintenance" | "club_fees" | "parking_fees" | "company_profile" | "project_area" | "unit_kinds"
  | "facilities" | "consultant" | "land_allocation" | "ministerial_decree" | "launches";

// Header text (lower-case, start of the cell) → field. Longest match wins.
const HEADERS: [string, Field][] = [
  ["destination", "destination"], ["developer", "developer"], ["company", "developer"],
  ["project area", "project_area"], ["project", "name"], ["location on map", "map_url"], ["location", "map_url"],
  ["phase", "phase"], ["unit type", "unit_type"], ["no of bedrooms", "bedrooms"], ["bedrooms", "bedrooms"],
  ["land from", "land_from"], ["land to", "land_to"], ["bua from", "bua_from"], ["bua to", "bua_to"],
  ["garden area from", "garden_from"], ["garden area to", "garden_to"], ["out area from", "garden_from"],
  ["out area to", "garden_to"], ["price from", "price_from"], ["price to", "price_to"], ["price per meter", "ppm"],
  ["price per m", "ppm"], ["finishing", "finishing"], ["delivery", "delivery"], ["payment plan", "payment_plan"],
  ["cash discount", "cash_discount"], ["maintenance", "maintenance"], ["club fees", "club_fees"],
  ["parking fees", "parking_fees"], ["company profile", "company_profile"], ["type of units", "unit_kinds"],
  ["facilities", "facilities"], ["engineering consultant", "consultant"], ["land allocation", "land_allocation"],
  ["ministerial decree", "ministerial_decree"], ["launches", "launches"],
];

const PROJECT_TEXT: Field[] = ["maintenance", "club_fees", "parking_fees", "company_profile", "project_area",
  "unit_kinds", "facilities", "consultant", "land_allocation", "ministerial_decree", "launches"];
// Unit fields that, when left blank, mean "same as the row above" inside a project.
const CARRY: Field[] = ["phase", "finishing", "delivery", "payment_plan", "cash_discount"];

const AR_DIGITS = /[٠-٩]/g;
const clean = (v: Cell): string => {
  if (v === null || v === undefined) return "";
  const s = String(v).replace(AR_DIGITS, (d) => String(d.charCodeAt(0) - 0x660))
    .split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n").trim();
  return /^[-–—_.\s]*$/.test(s) || /^(n\/?a|not available|none)$/i.test(s) ? "" : s;
};
const oneLine = (s: string) => s.replace(/\s*\n\s*/g, " ");

/** "17,722,000 LE" → 17722000, "12.000.000" → 12000000, "4.5M" → 4500000. null if unreadable. */
/** Prices: "2.7M" is millions. Sizes (area = true): "52 m" is 52 metres. */
export function parseNumber(v: Cell, area = false): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  let s = clean(v).toLowerCase();
  if (!s) return null;
  s = s.replace(/egp|le|l\.e\.?|جنيه|m²|m2|sqm|acres?|متر|م/g, "").replace(/\s+/g, "");
  if (area) s = s.replace(/(meters?|metres?|mt|m)$/, "");
  let mult = 1;
  if (/^\d+(\.\d+)?m$/.test(s)) { mult = 1e6; s = s.slice(0, -1); }
  else if (/^\d+(\.\d+)?k$/.test(s)) { mult = 1e3; s = s.slice(0, -1); }
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");       // 12.000.000
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, ""); // 12,000,000.5
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return Number(s) * mult;
}

/** "51,816 : 63,268" → [51816, 63268]; a single value → [x, null]. */
export function parseRange(v: Cell, area = false): [number | null, number | null, boolean] {
  if (v === null || v === undefined || v === "") return [null, null, true];
  if (typeof v === "number") return [v, null, true];
  const parts = clean(v).split(/\s*(?::|–|—|\bto\b|\s-\s)\s*/i).filter(Boolean);
  if (parts.length === 2) {
    const a = parseNumber(parts[0], area), b = parseNumber(parts[1], area);
    if (a !== null && b !== null) return [Math.min(a, b), Math.max(a, b), true];
  }
  const n = parseNumber(v, area);
  return [n, null, n !== null || clean(v) === ""];
}

export function parseBedrooms(v: Cell): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? Math.round(v) : null;
  const s = clean(v).toLowerCase();
  if (!s) return null;
  if (/studio/.test(s)) return 0;
  const m = s.match(/\d+/);
  return m ? Number(m[0]) : null;
}

/** 0.25 → "25%", 40 → "40%", text stays as written. */
export function percent(v: Cell): string {
  if (typeof v === "number") {
    if (v > 0 && v <= 1) return `${Math.round(v * 10000) / 100}%`;
    if (v > 1 && v <= 100) return `${v}%`;
    return String(v);
  }
  return oneLine(clean(v)).replace(/(\d)\s+%/g, "$1%");
}

export function coordinates(url: string): [number, number] | null {
  // Most exact first: the place's own pin (!3d…!4d…), then a query, then the map's centre (@…).
  const u = (() => { try { return decodeURIComponent(url); } catch { return url; } })();
  const pats = [/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, /[?&](?:q|ll|query|destination)=(-?\d+\.\d+),\s*\+?(-?\d+\.\d+)/,
    /\/(?:search|place|dir)\/(-?\d+\.\d+),\s*\+?(-?\d+\.\d+)/, /@(-?\d+\.\d+),(-?\d+\.\d+)/,
    /^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/];
  for (const p of pats) {
    const m = u.match(p);
    if (m) {
      const lat = Number(m[1]), lng = Number(m[2]);
      if (lat > 21 && lat < 32.5 && lng > 24 && lng < 37.5) return [lat, lng]; // inside Egypt
    }
  }
  return null;
}

export function category(type: string): string {
  const t = type.toLowerCase();
  if (/studio/.test(t)) return "studio";
  if (/penthouse|roof/.test(t)) return "penthouse";
  if (/duplex/.test(t)) return "duplex";
  if (/town/.test(t)) return "townhouse";
  if (/twin/.test(t)) return "twinhouse";
  if (/villa|palace|mansion|stand\s*alone|^[smlf]v\b/.test(t)) return "villa";
  if (/chalet|cabin/.test(t)) return "chalet";
  if (/office|clinic|admin|medical/.test(t)) return "office";
  if (/retail|shop|commercial|store/.test(t)) return "retail";
  if (/apartment|flat|loft|serviced|unit|garden|typical|ground/.test(t)) return "apartment";
  return "other";
}

export const CATEGORIES = ["apartment", "duplex", "penthouse", "studio", "townhouse", "twinhouse", "villa", "chalet", "office", "retail", "other"];
export const CATEGORY_LABEL: Record<string, string> = {
  apartment: "Apartment", duplex: "Duplex", penthouse: "Penthouse", studio: "Studio", townhouse: "Townhouse",
  twinhouse: "Twin house", villa: "Villa", chalet: "Chalet", office: "Office / clinic", retail: "Retail", other: "Other",
};

const keyOf = (...parts: string[]) => parts.map((p) => oneLine(p).toLowerCase()).join("|");

function headerMap(row: Cell[]) {
  const map = new Map<Field, number[]>();
  row.forEach((h, i) => {
    const t = oneLine(clean(h)).toLowerCase();
    if (!t) return;
    let best: [string, Field] | null = null;
    for (const pair of HEADERS) if (t.startsWith(pair[0]) && (!best || pair[0].length > best[0].length)) best = pair;
    if (best) map.set(best[1], [...(map.get(best[1]) ?? []), i]);
  });
  return map;
}

export function parseWorkbook(sheets: Sheet[]): ParsedFile {
  const warnings: Warning[] = [];
  const skippedSheets: string[] = [];
  const byKey = new Map<string, MarketProject>();
  const lists: ParsedFile["lists"] = [];

  for (const sh of sheets) {
    const hi = sh.rows.slice(0, 12).findIndex((r) => r.some((c) => oneLine(clean(c)).toLowerCase() === "project"));
    if (hi < 0) { if (sh.rows.some((r) => r.some((c) => c !== null))) skippedSheets.push(sh.name); continue; }
    const H = headerMap(sh.rows[hi]);
    if (!H.has("unit_type")) { skippedSheets.push(sh.name); continue; }

    const title = sh.rows.slice(0, hi).flat().map((c) => oneLine(clean(c))).find(Boolean) || sh.name;
    const listName = title;
    const region = title.includes(" - ") ? title.split(" - ").pop()!.trim() : sh.name.trim();
    const readyList = /ready\s*to\s*move/i.test(title);

    const raw = (r: Cell[], f: Field): Cell[] => (H.get(f) ?? []).map((i) => r[i] ?? null);
    const txt = (r: Cell[], f: Field) => [...new Set(raw(r, f).map(clean).filter(Boolean))].join(" · ");
    const first = (r: Cell[], f: Field): Cell => raw(r, f).find((c) => clean(c) !== "") ?? null;

    let cur: { dest: string; dev: string; name: string; map: string } = { dest: "", dev: "", name: "", map: "" };
    let carry: Partial<Record<Field, string>> = {};
    let curKey = "";
    let listProjects = 0, listUnits = 0;

    for (let ri = hi + 1; ri < sh.rows.length; ri++) {
      const r = sh.rows[ri];
      if (!r || !r.some((c) => clean(c) !== "")) continue;
      const rowNo = ri + 1;
      const dest = oneLine(txt(r, "destination")), dev = oneLine(txt(r, "developer")), name = oneLine(txt(r, "name"));
      if (name && (name !== cur.name || (dev && dev !== cur.dev) || (dest && dest !== cur.dest))) {
        cur = { dest: dest || cur.dest, dev: dev || cur.dev, name, map: "" };
        carry = {};
      } else if (dev && dev !== cur.dev) {
        cur = { ...cur, dev };
      }
      if (!cur.name) continue; // rows before the first project
      const mapUrl = oneLine(txt(r, "map_url"));
      if (mapUrl) cur.map = mapUrl;

      const destination = cur.dest || (H.has("destination") ? "" : region);
      const key = keyOf(listName, destination, cur.dev, cur.name);
      let p = byKey.get(key);
      if (!p) {
        p = {
          key, list_name: listName, region, destination, developer: cur.dev, name: cur.name,
          status: readyList ? "ready" : "under_construction", phases: "", map_url: "", latitude: null, longitude: null,
          finishing: "", delivery: "", payment_plan: "", cash_discount: "", maintenance: "", club_fees: "",
          parking_fees: "", company_profile: "", project_area: "", unit_kinds: "", facilities: "", consultant: "",
          land_allocation: "", ministerial_decree: "", launches: "", units: [],
        };
        byKey.set(key, p);
        listProjects++;
      }
      if (key !== curKey) { curKey = key; carry = {}; }
      if (!p.map_url && cur.map) {
        p.map_url = cur.map;
        const ll = coordinates(cur.map);
        if (ll) [p.latitude, p.longitude] = ll;
      }
      for (const f of PROJECT_TEXT) {
        if ((p as any)[f]) continue;
        (p as any)[f] = f === "maintenance" ? percent(first(r, f)) : txt(r, f);
      }

      const unitType = oneLine(txt(r, "unit_type"));
      const [pf, pfTo, okF] = parseRange(first(r, "price_from"));
      const [pt, , okT] = parseRange(first(r, "price_to"));
      if (!unitType && pf === null) continue; // project info only, no unit on this row
      for (const f of CARRY) {
        // Payment plans keep their line breaks: one option per line.
        const v = f === "cash_discount" ? percent(first(r, f)) : f === "payment_plan" ? txt(r, f) : oneLine(txt(r, f));
        if (v) carry[f] = v;
      }
      let priceFrom = pf, priceTo = pt ?? pfTo;
      for (const [label, ok, v] of [["Price From", okF, first(r, "price_from")], ["Price To", okT, first(r, "price_to")]] as const) {
        if (!ok) warnings.push({ sheet: sh.name, row: rowNo, project: cur.name, message: `${label} "${clean(v)}" isn't a number, so it was left empty.` });
      }
      for (const which of ["from", "to"] as const) {
        const val = which === "from" ? priceFrom : priceTo;
        if (val !== null && val > 0 && val < 1000) {
          warnings.push({ sheet: sh.name, row: rowNo, project: cur.name, message: `Price ${val} looks like millions; read as ${val} million.` });
          if (which === "from") priceFrom = val * 1e6; else priceTo = val * 1e6;
        }
      }
      if (priceFrom === null && priceTo !== null) { priceFrom = priceTo; priceTo = null; }
      if (priceTo !== null && priceFrom !== null && priceTo === priceFrom) priceTo = null;
      if (priceTo !== null && priceFrom !== null && priceTo < priceFrom) [priceFrom, priceTo] = [priceTo, priceFrom];

      const [ppmA, ppmB] = parseRange(first(r, "ppm"));
      const num = (f: Field) => parseNumber(first(r, f), true); // only sizes use it
      const bua = parseRange(first(r, "bua_from"), true);
      let buaFrom = bua[0], buaTo = num("bua_to") ?? bua[1];
      if (buaTo !== null && buaFrom !== null && buaTo === buaFrom) buaTo = null;
      const u: MarketUnit = {
        phase: carry.phase ?? "", unit_type: unitType || "Unit", category: category(unitType),
        bedrooms: parseBedrooms(first(r, "bedrooms")),
        land_from: num("land_from"), land_to: num("land_to"), bua_from: buaFrom, bua_to: buaTo,
        garden_from: num("garden_from"), garden_to: num("garden_to"),
        price_from: priceFrom, price_to: priceTo,
        ppm_from: ppmA, ppm_to: ppmB !== null && ppmB !== ppmA ? ppmB : null,
        finishing: carry.finishing ?? "", delivery: carry.delivery ?? "",
        payment_plan: carry.payment_plan ?? "", cash_discount: carry.cash_discount ?? "",
      };
      // Price per m² missing but price and size known: work it out.
      if (u.ppm_from === null && u.price_from && u.bua_from) u.ppm_from = Math.round(u.price_from / u.bua_from);
      p.units.push(u);
      listUnits++;
    }
    lists.push({ name: listName, sheet: sh.name, projects: listProjects, units: listUnits });
  }

  for (const p of byKey.values())
    if (!p.units.length) {
      const note = p.map_url && !/^https?:/i.test(p.map_url) ? ` (marked "${p.map_url}")` : "";
      warnings.push({ sheet: p.list_name, row: 0, project: p.name, message: `Has no unit rows${note}, so it was left out.` });
    }
  const projects = [...byKey.values()].filter((p) => p.units.length);
  for (const p of projects) {
    const firstWith = (f: keyof MarketUnit) => (p.units.find((u) => u[f]) as any)?.[f] ?? "";
    p.finishing = [...new Set(p.units.map((u) => u.finishing).filter(Boolean))].join(" / ");
    p.delivery = firstWith("delivery");
    p.payment_plan = firstWith("payment_plan");
    p.cash_discount = firstWith("cash_discount");
    p.phases = [...new Set(p.units.map((u) => u.phase).filter(Boolean))].join(", ");
    if (p.status !== "ready" && p.units.some((u) => /ready|rtm|immediate/i.test(u.delivery))) p.status = "ready";
    if (!p.units.some((u) => u.price_from !== null))
      warnings.push({ sheet: p.list_name, row: 0, project: p.name, message: "No unit has a price." });
  }
  return { projects, lists, warnings, skippedSheets };
}
