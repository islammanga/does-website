import Link from "next/link";
import type { Metadata } from "next";
import { requireMember } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { loadCompare, parseIds } from "@/lib/market/compare-data";
import { ProposalSheet } from "@/components/admin/ProposalSheet";
import { PrintButton } from "@/components/admin/PrintButton";

type SP = { ids?: string; client?: string; units?: string };
const clientName = (sp: SP) => (sp.client ?? "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 80);

// The browser uses the page title as the PDF's file name.
export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  const c = clientName(await searchParams);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());
  return { title: `Dose Investment proposal${c ? ` - ${c}` : ""} - ${day}`, robots: { index: false } };
}

// A client-ready comparison (see ProposalSheet); opens the print window itself.
export default async function Proposal({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const me = await requireMember();
  const ids = parseIds(sp.ids);
  const supa = await serverClient();
  const data = ids.length ? await loadCompare(supa, ids) : null;
  const cols = data?.cols ?? [];
  const client = clientName(sp);
  const withUnits = sp.units === "1";

  if (!data || cols.length < 1) {
    return (
      <div className="pp-tools no-print">
        <p className="notice err">These projects are no longer in the market data.</p>
        <Link className="btn light" href="/dashboard">← Market map</Link>
      </div>
    );
  }

  return (
    <>
      {/* 3–4 projects need the width of a landscape page */}
      {cols.length > 2 && <style>{"@page { size: A4 landscape; }"}</style>}

      <div className="pp-tools no-print">
        <PrintButton auto />
        <Link className="btn light" href={`/dashboard/compare?ids=${cols.map((c) => c.p.id).join(",")}`}>← Back to compare</Link>
        <p className="help">In the window that opens, choose <b>Save as PDF</b> as the printer, then <b>Save</b>. On a phone: <b>Share</b>, then <b>Print</b>, then share or save the PDF.</p>
      </div>

      <ProposalSheet data={data} client={client} withUnits={withUnits} partner={me} />
    </>
  );
}
