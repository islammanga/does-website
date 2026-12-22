import Link from "next/link";
import { serverClient } from "@/lib/supabase/server";
import { allRows } from "@/lib/supabase/all-rows";
import { mediaUrl } from "@/lib/data";
import { Flash } from "@/components/admin/Shell";
import { PlanUpload } from "@/components/admin/PlanUpload";

const when = (s: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", dateStyle: "medium" }).format(new Date(s));

// Admin → Map master plans: every master plan laid over the satellite map.
export default async function MasterPlansPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const supa = await serverClient();
  const [{ data: plans }, { data: projects }, { data: market }] = await Promise.all([
    supa.from("master_plans").select("id, name, image_path, is_published, updated_at, project:projects(name_en, slug), market:market_projects(name, list_name)").order("updated_at", { ascending: false }),
    supa.from("projects").select("id, name_en").order("name_en"),
    allRows((a, b) => supa.from("market_projects").select("id, name, list_name, project_id").order("name").range(a, b)),
  ]);
  const projectOpts = (projects ?? []).map((p) => ({ value: `p:${p.id}`, label: p.name_en }));
  // Market projects that are already linked to a website project are reached through it.
  const marketOpts = ((market ?? []) as any[]).filter((m) => !m.project_id).map((m) => ({ value: `m:${m.id}`, label: `${m.name} · ${String(m.list_name).replace(/^(Ready To Move|Residential Projects) - /, "")}` }));
  const one = (x: any) => (Array.isArray(x) ? x[0] : x);

  return (
    <>
      <header className="fd-head">
        <div>
          <p className="kick">Admin · Master plans</p>
          <h1>Master plans, <em>on the satellite map.</em></h1>
          <p className="help mi-lead">Shown on top of the satellite map when visitors zoom in. Website projects appear on the public map and in the partner portal; projects only in the price sheets appear in the partner portal.</p>
        </div>
      </header>
      <Flash sp={sp} />

      <section id="add" className="card ed-card mp-add">
        <h2>Add a master plan</h2>
        <PlanUpload projects={projectOpts} market={marketOpts} />
      </section>

      <h2 className="mp-h">Master plans · {plans?.length ?? 0}</h2>
      {plans?.length ? (
        <div className="mp-grid">
          {plans.map((p: any) => {
            const proj = one(p.project), mk = one(p.market);
            return (
              <Link key={p.id} href={`/admin/master-plans/${p.id}`} className="mp-card card">
                <img src={mediaUrl(p.image_path)!} alt="" loading="lazy" />
                <span className="mp-card-body">
                  <b>{p.name || proj?.name_en || mk?.name}</b>
                  <small>{proj ? `Website: ${proj.name_en}` : `Market map: ${mk?.name ?? "—"}`}</small>
                  <span>
                    <span className={`tag${p.is_published ? " tag-dark" : ""}`}>{p.is_published ? "On the map" : "Not on the map yet"}</span>
                    <small> · {when(p.updated_at)}</small>
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      ) : <p className="sub">No master plans yet. Add the first one above.</p>}
    </>
  );
}
