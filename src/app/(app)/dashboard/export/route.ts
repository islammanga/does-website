// Partner dashboard → CSV download of every unit that matches the current filters.
// Members only; the database (RLS) checks this again.
import { requireMember } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { allRows } from "@/lib/supabase/all-rows";
import { csvFile } from "@/lib/csv";
import { filterArgs, type MarketFilters } from "@/lib/market/filters";
import { CATEGORY_LABEL } from "@/lib/market/normalize";

export async function GET(req: Request) {
  await requireMember();
  const sp = Object.fromEntries(new URL(req.url).searchParams) as MarketFilters;
  const supa = await serverClient();
  const args = filterArgs(sp);
  const { data, error } = await allRows((a, b) => supa.rpc("market_export", args).range(a, b));
  if (error) return new Response(`Export failed: ${error.message}`, { status: 500 });

  const head = ["List", "Area", "District", "Developer", "Project", "Status", "Phase", "Unit type", "Category", "Bedrooms",
    "BUA from (m²)", "BUA to (m²)", "Garden from (m²)", "Garden to (m²)", "Land from (m²)", "Land to (m²)",
    "Price from (EGP)", "Price to (EGP)", "Price per m² from", "Price per m² to", "Finishing", "Delivery",
    "Payment plan", "Cash discount", "Maintenance", "Club fees", "Parking", "Map link"];
  const rows = (data ?? []).map((r: any) => [
    r.list_name, r.region, r.destination, r.developer, r.project, r.status === "ready" ? "Ready to move" : "Under construction",
    r.phase, r.unit_type, CATEGORY_LABEL[r.category] ?? r.category, r.bedrooms === 0 ? "Studio" : r.bedrooms,
    r.bua_from, r.bua_to, r.garden_from, r.garden_to, r.land_from, r.land_to, r.price_from, r.price_to, r.ppm_from, r.ppm_to,
    r.finishing, r.delivery, r.payment_plan, r.cash_discount, r.maintenance, r.club_fees, r.parking_fees, r.map_url,
  ]);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
  return new Response(csvFile(head, rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="dose-market-map_${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
