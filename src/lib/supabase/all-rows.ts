// Supabase returns at most 1,000 rows per request (Settings → API → Max rows),
// whatever .limit() asks for. This fetches a query page by page until it ends.
const PAGE = 1000;

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/** `build(from, to)` must return the query with `.range(from, to)` applied. */
export async function allRows<T = any>(build: (from: number, to: number) => Page<T>, max = 20000) {
  const rows: T[] = [];
  for (let from = 0; from < max; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error) return { data: null, error };
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) break;
  }
  return { data: rows, error: null };
}
