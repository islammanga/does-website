import Link from "next/link";
import { notFound } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import { mediaUrl } from "@/lib/data";
import { mapboxToken } from "@/lib/env";
import { deletePlan } from "@/lib/admin/plans";
import { Flash } from "@/components/admin/Shell";
import { PlanEditorLoader } from "@/components/admin/PlanEditorLoader";
import { Ic } from "@/components/admin/PortalIcons";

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

  const { data: all } = await supa.from("master_plans").select("id, name, image_path, is_published, project:projects(name_en), market:market_projects(name)").order("updated_at", { ascending: false }).limit(100);
  const title = plan.name || proj?.name_en || mk?.name;

  return (
    <div className="mpd">
      <header className="mpd-top">
        <Link className="mpd-back" href="/admin/master-plans"><Ic.back /> Master plans</Link>
        <div className="mpd-t">
          <p className="kick">Master plan</p>
          <h1>{title}</h1>
        </div>
        <p className="mpd-sub">
          {proj ? <>Website project: <Link href={`/en/projects/${proj.slug}`} target="_blank">{proj.name_en}</Link></> : <>Partner map project: {mk?.name}</>}
          {mk && proj && <> · price sheet: {mk.name}</>}
        </p>
        <Link className="btn light sm" href={proj ? "/en/projects?view=map" : "/dashboard?view=map"} target="_blank"><Ic.map /> See it on the map</Link>
      </header>
      <Flash sp={sp} />
      <div className="mpd-grid">
        <nav className="mpd-list" aria-label="Master plans">
          <p className="lbl">Master plans · {all?.length ?? 0}</p>
          <ul>
            {(all ?? []).map((x: any) => (
              <li key={x.id}>
                <Link href={`/admin/master-plans/${x.id}`} aria-current={x.id === plan.id ? "page" : undefined}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={mediaUrl(x.image_path)!} alt="" loading="lazy" />
                  <span><b>{x.name || one(x.project)?.name_en || one(x.market)?.name}</b><small className={x.is_published ? "on" : undefined}>{x.is_published ? "On the map" : "Not on the map yet"}</small></span>
                </Link>
              </li>
            ))}
          </ul>
          <Link className="mpd-add" href="/admin/master-plans#add"><Ic.upload /> Upload a plan image</Link>
          <details className="mpd-del">
            <summary>Delete this master plan…</summary>
            <form action={deletePlan.bind(null, plan.id)}>
              <label className="check"><input type="checkbox" name="confirm" value="yes" required /> Yes, delete it and its image</label>
              <button className="btn danger sm" type="submit"><Ic.trash /> Delete</button>
            </form>
          </details>
        </nav>
        <PlanEditorLoader
          id={plan.id} url={mediaUrl(plan.image_path)!} token={mapboxToken()} isNew={sp.new === "1"} pin={place}
          start={{
            lat: Number(plan.center_lat), lng: Number(plan.center_lng), widthM: Number(plan.width_m), heightM: Number(plan.height_m),
            rotation: Number(plan.rotation), opacity: Number(plan.opacity), name: plan.name ?? "", published: !!plan.is_published,
          }}
        />
      </div>
    </div>
  );
}
