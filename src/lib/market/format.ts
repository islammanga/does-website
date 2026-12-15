// Number formatting for the partner dashboard (English).
export const fmtInt = (n: number | null | undefined) => (n == null ? "—" : Math.round(Number(n)).toLocaleString("en-US"));

/** 4257143 → "4.26M", 950000 → "950K". */
export function short(n: number | null | undefined) {
  if (n == null) return "—";
  const v = Number(n);
  if (v >= 1e6) return `${(v / 1e6).toFixed(v >= 1e8 ? 0 : 2).replace(/\.?0+$/, "")}M`;
  if (v >= 1e4) return `${Math.round(v / 1e3)}K`;
  return fmtInt(v);
}

/** A range "4.26M – 7.07M", or a single value when both ends match or one is missing. */
export function range(a: number | null | undefined, b: number | null | undefined, f: (n: number) => string = (n) => short(n)) {
  if (a == null && b == null) return "—";
  if (a == null || b == null || Number(a) === Number(b)) return f(Number(a ?? b));
  return `${f(Number(a))} – ${f(Number(b))}`;
}

export const area = (a: number | null | undefined, b?: number | null) => (a == null && b == null ? "—" : `${range(a, b, fmtInt)} m²`);
export const beds = (a: number | null | undefined, b?: number | null) => {
  if (a == null && b == null) return "—";
  const one = (n: number) => (n === 0 ? "Studio" : String(n));
  return a == null || b == null || a === b ? one(Number(a ?? b)) : `${one(Number(a))}–${b}`;
};
