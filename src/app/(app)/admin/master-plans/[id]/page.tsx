import Link from "next/link";
import { notFound } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import { mediaUrl } from "@/lib/data";
import { mapboxToken } from "@/lib/env";
import { deletePlan } from "@/lib/admin/plans";
import { Flash } from "@/components/admin/Shell";
import { PlanEditorLoader } from "@/components/admin/PlanEditorLoader";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function MasterPlanPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const supa = await serverClient();
  const { data: plan } = await supa.from("master_plans")
    .select("*, project:projects(name_en, slug, latitude, longitude), market:market_projects(id, name, latitude, longitude)")
    .eq("id", id).maybeSingle();
  if (!plan) notFound();
  const one = (x: any) => (Array.isArray(x) ? x[0] : x);
  const proj = one(plan.project), mk = one(plan.market);
  const place = proj?.latitude != null ? { lat: Number(proj.latitude), lng: Number(proj.longitude), name: proj.name_en }
    : mk?.latitude != null ? { lat: Number(mk.latitude), lng: Number(mk.longitude), name: mk.name } : null;

  return (
    <>
      <p className="sub"><Link href="/admin/master-plans">← Map master plans</Link></p>
      <div className="top">
        <div>
          <h1>{plan.name || proj?.name_en || mk?.name}</h1>
          <p className="sub">
            {proj ? <>Website project: <Link href={`/en/projects/${proj.slug}`} target="_blank">{proj.name_en} ↗</Link></> : <>Market map project: {mk?.name}</>}
            {mk && proj && <> · market map: {mk.name}</>}
          </p>
        </div>
        <div className="actions">
          <Link className="btn light" href={proj ? "/en/projects?view=map" : "/dashboard?view=map"} target="_blank">See it on the map ↗</Link>
        </div>
      </div>
      <Flash sp={sp} />
      <PlanEditorLoader
        id={plan.id} url={mediaUrl(plan.image_path)!} token={mapboxToken()} isNew={sp.new === "1"} pin={place}
        start={{
          lat: Number(plan.center_lat), lng: Number(plan.center_lng), widthM: Number(plan.width_m), heightM: Number(plan.height_m),
          rotation: Number(plan.rotation), opacity: Number(plan.opacity), name: plan.name ?? "", published: !!plan.is_published,
        }}
      />

      <details className="card" style={{ marginTop: 24 }}>
        <summary>Delete this master plan</summary>
        <form action={deletePlan.bind(null, plan.id)} style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 12 }}>
          <label className="check"><input type="checkbox" name="confirm" value="yes" /> Yes, delete it and its image</label>
          <button className="btn danger" type="submit">Delete</button>
        </form>
      </details>
    </>
  );
}
