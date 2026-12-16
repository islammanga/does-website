import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import { formatPrice } from "@/lib/i18n";

export default async function MemberProject({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supa = await serverClient();
  const { data: p } = await supa
    .from("projects")
    .select("*, area:areas(name_en), developer:developers(name_en), units:project_units(*), plans:project_payment_plans(*)")
    .eq("slug", slug).maybeSingle();
  if (!p) notFound();
  // Projects from the market price lists: the full market page has every unit.
  const { data: mk } = await supa.from("market_projects").select("id").eq("project_id", p.id).order("updated_at", { ascending: false }).limit(1).maybeSingle();
  if (mk) redirect(`/dashboard/market/${mk.id}`);
  const { data: priv } = await supa.from("project_private").select("*").eq("project_id", p.id).maybeSingle();
  const docs: { name: string; path: string }[] = priv?.documents ?? [];
  const signed = docs.length
    ? (await supa.storage.from("documents").createSignedUrls(docs.map((d) => d.path), 60 * 60)).data ?? []
    : [];

  const facts = [
    ["Starting price", formatPrice(p.price_from, "en")], ["Price per m²", priv?.price_per_m2 != null ? formatPrice(priv.price_per_m2, "en") : "—"],
    ["Units available", priv?.units_available ?? "—"], ["Commission", priv?.commission_pct != null ? `${priv.commission_pct}%` : "—"],
    ["Delivery", p.delivery_year ?? "—"], ["Status", p.status.replace(/_/g, " ")],
  ];

  return (
    <>
      <p className="sub"><Link href="/dashboard">← Market map</Link></p>
      <div className="top">
        <div><h1>{p.name_en}</h1><p className="sub">{p.developer?.name_en} · {p.area?.name_en}</p></div>
        <Link className="btn light" href={`/en/projects/${p.slug}`} target="_blank">Public page ↗</Link>
      </div>
      <div className="grid">{facts.map(([l, v]) => <div key={l} className="card stat"><b style={{ fontSize: 22 }}>{v}</b><span>{l}</span></div>)}</div>

      <h2>Payment details</h2>
      <div className="card private" style={{ whiteSpace: "pre-wrap" }}>{priv?.payment_details || "—"}</div>
      <h2>Internal notes</h2>
      <div className="card private" style={{ whiteSpace: "pre-wrap" }}>{priv?.internal_notes || "—"}</div>

      {p.units?.length > 0 && (
        <>
          <h2>Units</h2>
          <div className="scroll"><table>
            <thead><tr><th scope="col">Type</th><th scope="col">Bedrooms</th><th scope="col">Size (m²)</th><th scope="col">From</th></tr></thead>
            <tbody>{p.units.map((u: any) => <tr key={u.id}><td>{u.type_en}</td><td>{u.bedrooms}</td><td>{u.size_from}{u.size_to ? ` – ${u.size_to}` : ""}</td><td>{formatPrice(u.price_from, "en")}</td></tr>)}</tbody>
          </table></div>
        </>
      )}
      {p.plans?.length > 0 && (
        <>
          <h2>Payment plans</h2>
          <div className="grid">{p.plans.map((pl: any) => <div key={pl.id} className="card"><b>{pl.name_en}</b><div className="sub">{pl.down_payment_pct}% down{pl.years ? ` · ${pl.years} years` : ""}</div></div>)}</div>
        </>
      )}
      <h2>Documents</h2>
      {docs.length ? (
        <ul className="card" style={{ margin: 0, paddingInlineStart: 40 }}>
          {docs.map((d, i) => <li key={d.path}><a href={signed[i]?.signedUrl ?? "#"} target="_blank" rel="noreferrer">{d.name}</a></li>)}
        </ul>
      ) : <p className="sub">No documents uploaded.</p>}
    </>
  );
}
