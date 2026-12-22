// Leads → CSV download, for a date range (Cairo time) and optional status. Admins only.
import { requireAdmin } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { allRows } from "@/lib/supabase/all-rows";
import { csvCell as cell } from "@/lib/csv";
import { isLeadStatus, leadBudget, leadFrom, leadPay, leadStatusLabel, leadTimeline, leadWants } from "@/lib/admin/leads";

const TZ = "Africa/Cairo";

/** The UTC instant of midnight in Cairo at the start of `day` (YYYY-MM-DD). */
function cairoMidnight(day: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const [y, m, d] = day.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d);
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
    .formatToParts(new Date(guess)).map((p) => [p.type, p.value]));
  const asCairo = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  return new Date(guess - (asCairo - guess));
}

export async function GET(req: Request) {
  await requireAdmin();
  const url = new URL(req.url);
  const from = cairoMidnight(url.searchParams.get("from") ?? "");
  const toDay = cairoMidnight(url.searchParams.get("to") ?? "");
  const to = toDay ? new Date(toDay.getTime() + 864e5) : null; // include the whole "to" day
  const status = url.searchParams.get("status") ?? "";

  const supa = await serverClient();
  const query = () => {
    let q = supa.from("leads").select("*, project:projects(name_en), owner:profiles!leads_assigned_to_fkey(full_name, email)").order("created_at", { ascending: true }).order("id");
    if (from) q = q.gte("created_at", from.toISOString());
    if (to) q = q.lt("created_at", to.toISOString());
    if (isLeadStatus(status)) q = q.eq("status", status);
    return q;
  };
  const { data, error } = await allRows((a, b) => query().range(a, b));
  if (error) return new Response(`Export failed: ${error.message}`, { status: 500 });

  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const head = ["Received (Cairo)", "Name", "Phone", "Email", "Wants", "Project", "Unit type", "Budget", "Buying", "Pays by", "Best time", "Status", "Assigned to", "Notes", "Message", "Sent from", "Sent from page"];
  const lines = (data ?? []).map((l: any) => [
    fmt.format(new Date(l.created_at)).replace(",", ""), l.name, l.phone, l.email, leadWants(l), l.project?.name_en ?? "", l.unit_type, leadBudget(l.budget), leadTimeline(l.timeline), leadPay(l.pay_by),
    l.slot_at ? fmt.format(new Date(l.slot_at)).replace(",", "") : l.best_time, leadStatusLabel(l.status), l.owner?.full_name || l.owner?.email || "", l.notes ?? "", l.message, leadFrom(l), l.source_page,
  ].map(cell).join(","));
  // The BOM makes Excel read Arabic names correctly.
  const csv = "﻿" + [head.join(","), ...lines].join("\r\n") + "\r\n";
  const name = `leads_${url.searchParams.get("from") || "start"}_to_${url.searchParams.get("to") || "today"}.csv`.replace(/[^\w.-]/g, "");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
