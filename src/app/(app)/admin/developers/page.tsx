import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { RESOURCES, type Field } from "@/lib/admin/resources";
import { deleteRecord, saveRecord } from "@/lib/admin/actions";
import { serverClient } from "@/lib/supabase/server";
import { mediaUrl } from "@/lib/data";
import { Flash } from "@/components/admin/Shell";
import { Ic } from "@/components/admin/PortalIcons";
import { DirtyGuard } from "@/components/admin/DirtyGuard";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { FieldBlock, refOptions } from "@/components/admin/RecordForm";
import { ImageInput } from "@/components/admin/ImageInput";

export const metadata = { title: "Developers · Dose Investment" };

const clean = (s: string) => s.replace(/[%,()*\\]/g, " ").trim().slice(0, 80);
const ini = (n: string) => n.replace(/\[.*?\]\s*/g, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
// Where each field goes; anything not listed is shown at the end, so no field is ever left out of the form.
const MAIN = ["name_en", "name_ar", "description_en", "description_ar", "founded_year", "chairman_en", "chairman_ar", "sort_order"];
const LOGO = ["logo_url", "logo_on_dark"];
const FLAGS = ["is_published", "is_featured", "is_reviewed"];
const MORE = ["slug", "market_names"];
const LABEL: Record<string, string> = {
  name_en: "Name · English", name_ar: "Name · العربية", description_en: "Short description · English", description_ar: "Short description · العربية",
  chairman_en: "Chairman · English", chairman_ar: "Chairman · العربية", founded_year: "Founded (year)", sort_order: "Order in lists",
  is_published: "Published", is_featured: "On the home page", is_reviewed: "Dose reviewed",
};

// Developers (design: AdminDevelopers): the list on the left, the chosen developer's editor on the right.
export default async function Developers({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const r = RESOURCES.developers;
  const supa = await serverClient();
  const term = clean(sp.q ?? "");
  const noLogo = sp.need === "logo";

  let q = supa.from("developers").select("id, name_en, logo_url, logo_on_dark, is_published", { count: "exact" }).order("sort_order").order("name_en").limit(500);
  if (term) q = q.or(`name_en.ilike.%${term}%,name_ar.ilike.%${term}%`);
  if (noLogo) q = q.or("logo_url.is.null,logo_url.eq.");
  const [{ data: devs, count }, { data: counts }, { count: total }] = await Promise.all([
    q,
    supa.from("projects").select("developer_id").limit(5000),
    supa.from("developers").select("id", { count: "exact", head: true }),
  ]);
  const nProjects = new Map<string, number>();
  for (const p of counts ?? []) if (p.developer_id) nProjects.set(p.developer_id, (nProjects.get(p.developer_id) ?? 0) + 1);

  const isNew = sp.id === "new";
  const pickId = isNew ? null : sp.id && /^[0-9a-f-]{36}$/i.test(sp.id) ? sp.id : devs?.[0]?.id ?? null;
  let row: Record<string, any> | null = null;
  let projects: { id: string; name_en: string }[] = [];
  if (pickId) {
    const [{ data }, { data: ps }] = await Promise.all([
      supa.from("developers").select("*").eq("id", pickId).maybeSingle(),
      supa.from("projects").select("id, name_en").eq("developer_id", pickId).order("sort_order").order("name_en").limit(60),
    ]);
    row = data; projects = ps ?? [];
  }
  const refs = await refOptions(r.fields);
  const placed = new Set([...MAIN, ...LOGO, ...FLAGS, ...MORE]);
  const extra = r.fields.filter((f) => !placed.has(f.name));
  const block = (n: string | Field) => {
    const f = typeof n === "string" ? r.fields.find((x) => x.name === n) : n;
    if (!f) return null;
    const l = LABEL[f.name];
    const label = l?.endsWith(" · العربية") ? <b className="f-t">{l.slice(0, -10)} · <span className="ar-l" lang="ar">العربية</span></b> : l;
    return <FieldBlock key={f.name} f={f} v={row ? row[f.name] : undefined} row={row} refs={refs} label={label} />;
  };
  const listHref = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: sp.q, need: sp.need, id: sp.id, ...o })) if (v) p.set(k, v);
    const s = p.toString();
    return `/admin/developers${s ? `?${s}` : ""}`;
  };
  const show = isNew || row;
  const edited = row ? new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", day: "numeric", month: "short" }).format(new Date(row.updated_at)) : "";

  return (
    <>
      <header className="fd-head">
        <div><p className="kick">Admin</p><h1>Developers <span className="ld-week">· {total ?? 0}</span></h1></div>
        <Link className="btn gold" href={listHref({ id: "new" })}><Ic.plus /> Add a developer</Link>
      </header>
      <Flash sp={sp} />

      <div className="adv-grid">
        <section className="adv-list" aria-label="Developers">
          <form className="ld-search adv-search" role="search" action="/admin/developers">
            {noLogo && <input type="hidden" name="need" value="logo" />}
            <label className="sr-only" htmlFor="adv-q">Search developers</label>
            <Ic.search />
            <input id="adv-q" type="search" name="q" defaultValue={sp.q ?? ""} placeholder="Search developers" />
          </form>
          <div className="adv-filter">
            {noLogo ? <>Without a logo · {count ?? 0} <Link href={listHref({ need: undefined, id: undefined })}>Show all</Link></>
              : <Link href={listHref({ need: "logo", id: undefined })}>Show only those without a logo</Link>}
          </div>
          <ul>
            {(devs ?? []).map((d) => {
              const n = nProjects.get(d.id) ?? 0;
              return (
                <li key={d.id}>
                  <Link href={listHref({ id: d.id })} aria-current={d.id === pickId ? "true" : undefined}>
                    {d.logo_url
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img className={`adv-tile${d.logo_on_dark ? " dark" : ""}`} src={mediaUrl(d.logo_url)} alt="" loading="lazy" />
                      : <span className="adv-tile dark" aria-hidden="true">{ini(d.name_en)}</span>}
                    <span className="adv-t"><b>{d.name_en}</b><small>{n} {n === 1 ? "project" : "projects"}{d.is_published ? "" : " · hidden"}</small></span>
                    {!d.logo_url && <span className="apl-flag">No logo</span>}
                  </Link>
                </li>
              );
            })}
            {!devs?.length && <li className="adv-none">No developers match.</li>}
          </ul>
        </section>

        {show ? (
          <section className="card adv-ed" aria-label={row ? `Editing ${row.name_en}` : "New developer"}>
            <form action={saveRecord.bind(null, "developers", row ? row.id : null, row ? `/admin/developers?id=${row.id}` : "/admin/developers")}>
              <DirtyGuard />
              <div className="adv-h">
                <div>
                  <p className="kick">{row ? "Editing developer" : "New developer"}</p>
                  <h2>{row?.name_en ?? "New developer"}</h2>
                  {row && <p className="help">{projects.length} {projects.length === 1 ? "project" : "projects"} on Dose · edited {edited}</p>}
                </div>
                <SubmitButton label={row ? "Save" : "Create"} />
              </div>
              <div className="adv-body">
                <div className="adv-logo">
                  <span className="lbl">Logo</span>
                  <div className="adv-prev">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {row?.logo_url ? <img src={mediaUrl(row.logo_url)} alt={`${row.name_en} logo`} /> : <span>{row ? "No logo yet" : "New developer"}</span>}
                  </div>
                  <fieldset className="adv-tilepick">
                    <legend className="help">Tile</legend>
                    <div className="seg">
                      <label><input type="radio" name="logo_on_dark" value="" defaultChecked={!row?.logo_on_dark} />Light</label>
                      <label><input type="radio" name="logo_on_dark" value="on" defaultChecked={!!row?.logo_on_dark} />Dark</label>
                    </div>
                  </fieldset>
                  <p className="help">Use the dark tile when the logo is white. The website and partner pages use the same tile.</p>
                  <label className="f adv-up"><span className="sr-only">Upload a logo</span><ImageInput name="logo_url" /></label>
                  {row?.logo_url && <label className="check adv-rm"><input type="checkbox" name="logo_url__remove" />Remove the logo</label>}
                </div>
                <div className="fields ed-fields">{MAIN.map((n) => block(n))}</div>
              </div>
              <div className="adv-flags">{FLAGS.map((n) => block(n))}</div>
              <details className="adv-more">
                <summary>Web address and spellings in the price sheets</summary>
                <div className="fields ed-fields">{MORE.map((n) => block(n))}{extra.map((f) => block(f))}</div>
              </details>
            </form>
            {row && projects.length > 0 && (
              <>
                <h3 className="lbl adv-ph">Their projects on Dose</h3>
                <div className="fd-chips">
                  {projects.map((p) => <Link key={p.id} className="chip" href={`/admin/projects/${p.id}`}>{p.name_en} <Ic.arrow /></Link>)}
                </div>
              </>
            )}
            {row && (
              <details className="ed-del adv-del">
                <summary>Delete this developer…</summary>
                <form action={deleteRecord.bind(null, "developers", row.id)}>
                  <p className="help">{projects.length ? `Its ${projects.length} projects stay, without a developer.` : "It has no projects."} To only hide it, switch off Published.</p>
                  <label className="check"><input type="checkbox" name="confirm" value="yes" required />Yes, delete {row.name_en} permanently</label>
                  <button className="btn danger sm" type="submit"><Ic.trash /> Delete</button>
                </form>
              </details>
            )}
          </section>
        ) : <div className="fd-empty">Choose a developer on the left.</div>}
      </div>
    </>
  );
}
