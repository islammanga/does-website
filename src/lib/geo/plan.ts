// Master plans on the map: an image placed by its centre, size in metres and
// rotation, turned into the four corners MapLibre needs. Works at compound
// scale (a few km), where the earth is flat enough for simple maths.

export type LngLat = [number, number];
export type Placement = { lat: number; lng: number; widthM: number; heightM: number; rotation: number };

const M_PER_DEG_LAT = 111_320;
const mPerDegLng = (lat: number) => M_PER_DEG_LAT * Math.cos((lat * Math.PI) / 180);

/** Move a point by dx metres east and dy metres north. */
export function offset([lng, lat]: LngLat, dx: number, dy: number): LngLat {
  return [lng + dx / mPerDegLng(lat), lat + dy / M_PER_DEG_LAT];
}

/** Metres east/north from `a` to `b`. */
export function metresBetween(a: LngLat, b: LngLat): [number, number] {
  return [(b[0] - a[0]) * mPerDegLng(a[1]), (b[1] - a[1]) * M_PER_DEG_LAT];
}

/** Corners in the order MapLibre wants: top-left, top-right, bottom-right, bottom-left.
 *  rotation is clockwise in degrees (like a compass). */
export function corners(p: Placement): [LngLat, LngLat, LngLat, LngLat] {
  const t = (p.rotation * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
  const w = p.widthM / 2, h = p.heightM / 2;
  const at = (x: number, y: number) => offset([p.lng, p.lat], x * c + y * s, -x * s + y * c);
  return [at(-w, h), at(w, h), at(w, -h), at(-w, -h)];
}

/** Bounding box [west, south, east, north] of some corners. */
export function bbox(cs: LngLat[]): [number, number, number, number] {
  const xs = cs.map((c) => c[0]), ys = cs.map((c) => c[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/** Is a point inside a polygon (ray casting)? */
export function inside([x, y]: LngLat, poly: LngLat[]) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** A master plan as the maps receive it. */
export type MapPlan = { id: string; name: string; url: string; corners: LngLat[]; opacity: number; pinId?: string | null };

/** Parse stored corners safely (they come from the database). */
export function parseCorners(v: unknown): LngLat[] | null {
  if (!Array.isArray(v) || v.length !== 4) return null;
  const out = v.map((p) => (Array.isArray(p) && p.length === 2 ? [Number(p[0]), Number(p[1])] as LngLat : null));
  return out.every((p) => p && Number.isFinite(p[0]) && Number.isFinite(p[1])) ? (out as LngLat[]) : null;
}
