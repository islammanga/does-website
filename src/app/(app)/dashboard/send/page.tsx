import Link from "next/link";
import { serverClient } from "@/lib/supabase/server";
import { requireMember } from "@/lib/auth";
import { fmtInt } from "@/lib/market/format";
import { deliveryShort, parsePlan } from "@/lib/market/plan";
import { SendForm } from "@/components/admin/SendForm";
import { Ic } from "@/components/admin/PortalIcons";
import type { OfferItem } from "@/lib/offers";

export const metadata = { title: "Send to client · Dose Investment" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ids = (s: string | undefined, max: number) => [...new Set((s ?? "").split(",").map((x) => x.trim()).filter((x) => UUID.test(x)))].slice(0, max);
const one = <T,>(v: T | T[] | null | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;
const where = (p: any) => [p.destination?.split("\n")[0], p.region].filter((x: string | undefined, i: number, a: (string | undefined)[]) => x && a.indexOf(x) === i).join(", ");
const size = (a: number | null, b: number | null) => (a == null && b == null ? "" : a == null || b == null || Number(a) === Number(b) ? `${fmtInt(a ?? b)} m²` : `${fmtInt(a)} – ${fmtInt(b)} m²`);

function base(p: any): Omit<OfferItem, "t" | "cat" | "ph" | "b" | "s" | "pr" | "plans"> {
  return { pid: p.id, p: p.name, w: where(p), dev: p.developer ?? "", ready: p.status === "ready", dl: deliveryShort(p.delivery, p.status), cash: p.cash_discount ?? "" };
}

// Send to client (design: PortalSend): ?u=unit ids from a project page, or ?p=project ids from Find.
export default async function SendPage({ searchParams }: { searchParams: Promise<{ u?: string; p?: string }> }) {
  const sp = await searchParams;
  const me = await requireMember();
  const supa = await serverClient();
  const unitIds = ids(sp.u, 20);
  const projIds = unitIds.length ? [] : ids(sp.p, 4);
  let items: OfferItem[] = [];

  if (unitIds.length) {
    const { data } = await supa.from("market_units")
      .select("*, project:market_projects(id, name, developer, region, destination, status, delivery, payment_plan, cash_discount)")
      .in("id", unitIds);
    items = unitIds.map((id) => (data ?? []).find((u) => u.id === id)).filter(Boolean).map((u: any) => {
      const p = one(u.project);
      return { ...base(p), t: u.unit_type || "Unit", cat: u.category || "other", ph: u.phase || "", b: u.bedrooms, s: size(u.bua_from, u.bua_to),
        pr: u.price_from != null ? Number(u.price_from) : null, plans: parsePlan(u.payment_plan || p.payment_plan) };
    });
  } else if (projIds.length) {
    const { data } = await supa.from("market_projects")
      .select("id, name, developer, region, destination, status, delivery, payment_plan, cash_discount, units:market_units(price_from, bua_from, bua_to, payment_plan)")
      .in("id", projIds);
    items = projIds.map((id) => (data ?? []).find((p) => p.id === id)).filter(Boolean).map((p: any) => {
      const us = (p.units ?? []) as any[];
      const nums = (k: string) => us.map((u) => u[k]).filter((x) => x != null).map(Number);
      const pr = nums("price_from"), s1 = nums("bua_from"), s2 = [...s1, ...nums("bua_to")];
      const plans = parsePlan([p.payment_plan, ...us.map((u) => u.payment_plan)].filter(Boolean).join("\n"));
      return { ...base(p), t: "", cat: "", ph: "", b: null, s: s1.length ? size(Math.min(...s1), Math.max(...s2)) : "", pr: pr.length ? Math.min(...pr) : null, plans };
    });
  }

  const first = items[0];
  return (
    <>
      <Link className="back" href={first ? `/dashboard/market/${first.pid}` : "/dashboard"}><Ic.back /> Back to {first && new Set(items.map((i) => i.pid)).size === 1 ? first.p : "results"}</Link>
      <p className="kick">Send to a client</p>
      <h1 className="sd-h1">Make the offer, <em>in a minute.</em></h1>
      {items.length ? (
        <SendForm items={items} partner={{ name: (me.full_name || "").trim(), phone: me.phone ?? "" }} />
      ) : (
        <div className="fd-empty">
          Nothing picked yet. Tick projects in <Link href="/dashboard">Find a project</Link>, or tick units on a project page, then press <b>Send to client</b>.
        </div>
      )}
    </>
  );
}
