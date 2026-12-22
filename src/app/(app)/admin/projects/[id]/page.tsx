import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { RESOURCES, type Field } from "@/lib/admin/resources";
import { deleteRecord, saveChildRows, saveRecord } from "@/lib/admin/actions";
import { serverClient } from "@/lib/supabase/server";
import { fmtInt } from "@/lib/market/format";
import { Flash } from "@/components/admin/Shell";
import { Ic } from "@/components/admin/PortalIcons";
import { DirtyGuard } from "@/components/admin/DirtyGuard";
import { EditorTabs } from "@/components/admin/EditorTabs";
import { InlineRows } from "@/components/admin/InlineRows";
import { FieldBlock, RecordForm, refOptions } from "@/components/admin/RecordForm";
import { SaveBar, SaveButton } from "@/components/admin/SaveBar";

export const metadata = { title: "Edit project · Dose Investment" };

const FORM = "pe-form";
const SIDE = ["is_published", "is_featured", "slug"];
// Where each project field goes. Any field not listed here is shown at the end of Basics,
// so nothing is ever left out of the form (a missing field would be saved as empty).
const BASICS = ["name_en", "name_ar", "developer_id", "area_id", "status", "district", "unit_types_en", "unit_types_ar", "description_en", "description_ar"];
const NUMBERS = ["price_from", "down_payment_pct", "installment_years", "delivery_year", "land_area_acres", "sort_order", "units_total", "cash_discount_max"];
const UNITS = ["market_sync"];
const PHOTOS = ["cover_image_url", "gallery", "brochure_url", "master_plan_url"];
const LOCATION = ["latitude", "longitude", "nearby_en", "nearby_ar", "amenities_en", "amenities_ar"];
const LABEL: Record<string, string> = {
  name_en: "Project name · English", name_ar: "Project name · العربية", unit_types_en: "Unit types, short line · English", unit_types_ar: "Unit types, short line · العربية",
  description_en: "Description · English", description_ar: "Description · العربية", amenities_en: "Amenities · English", amenities_ar: "Amenities · العربية",
  nearby_en: "Nearby · English", nearby_ar: "Nearby · العربية", district: "District (e.g. R7, Golden Square)", sort_order: "Order in lists (low first)",
};

// Project editor (design: AdminProjectEdit): tabs, "On the website" card, ready-to-publish checklist.
export default async function EditProject({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  await requireAdmin();
  const isNew = id === "new";
  if (!isNew && !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const r = RESOURCES.projects;
  const supa = await serverClient();

  let row: Record<string, any> | null = null;
  let units: any[] = [], plans: any[] = [], priv: any = null, market: { units: number; name: string; id: string } | null = null;
  let dev = "", area = "";
  if (!isNew) {
    const { data } = await supa.from("projects").select("*, developer:developers(name_en), area:areas(name_en)").eq("id", id).maybeSingle();
    if (!data) notFound();
    row = data;
    dev = data.developer?.name_en ?? ""; area = data.area?.name_en ?? "";
    const [u, p, pr, mk] = await Promise.all([
      supa.from("project_units").select("*").eq("project_id", id).order("sort_order"),
      supa.from("project_payment_plans").select("*").eq("project_id", id).order("sort_order"),
      supa.from("project_private").select("*").eq("project_id", id).maybeSingle(),
      supa.from("market_projects").select("id, name, market_units(count)").eq("project_id", id).limit(1).maybeSingle(),
    ]);
    units = u.data ?? []; plans = p.data ?? []; priv = pr.data;
    if (mk.data) market = { id: mk.data.id, name: mk.data.name, units: (mk.data as any).market_units?.[0]?.count ?? 0 };
  }
  const refs = await refOptions(r.fields);
  const field = (n: string) => r.fields.find((f) => f.name === n);
  const placed = new Set([...SIDE, ...BASICS, ...NUMBERS, ...UNITS, ...PHOTOS, ...LOCATION]);
  const extra = r.fields.filter((f) => !placed.has(f.name));
  const block = (n: string | Field, form?: string) => {
    const f = typeof n === "string" ? field(n) : n;
    if (!f) return null;
    const l = LABEL[f.name];
    const label = l?.endsWith(" · العربية") ? <b className="f-t">{l.slice(0, -10)} · <span className="ar-l" lang="ar">العربية</span></b> : l;
    return <FieldBlock key={f.name} f={f} v={row ? row[f.name] : undefined} row={row} refs={refs} form={form} label={label} />;
  };

  const self = `/admin/projects/${id}`;
  const save = saveRecord.bind(null, "projects", isNew ? null : id, isNew ? "/admin/projects" : self);
  const photos = row ? (row.cover_image_url ? 1 : 0) + (Array.isArray(row.gallery) ? row.gallery.length : 0) : 0;
  const files = row ? [row.brochure_url, row.master_plan_url].filter(Boolean).length : 0;
  const checks: [boolean, string][] = row ? [
    [!!(row.name_en && row.name_ar), "Name in English and Arabic"],
    [!!row.price_from && (!!row.installment_years || plans.length > 0), "Starting price and plan"],
    [units.length > 0 || (market?.units ?? 0) > 0, "Units & prices"],
    [photos >= 3, "At least 3 photos"],
    [row.latitude != null && row.longitude != null, "Map location"],
    [!!row.brochure_url, "Brochure"],
    [!!(row.description_ar ?? "").trim(), "Arabic description"],
  ] : [];
  const done = checks.filter(([ok]) => ok).length;
  const saved = row ? new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(row.updated_at)) : "";
  const tabs = [
    { id: "basics", label: "Basics" },
    ...(row ? [
      { id: "units", label: `Units & prices · ${units.length + (market?.units ?? 0)}` },
      { id: "plans", label: `Payment plans · ${plans.length}` },
    ] : []),
    { id: "photos", label: `Photos & files · ${photos + files}` },
    { id: "location", label: "Location" },
    ...(row ? [{ id: "partner", label: "Partner-only" }] : []),
  ];
  const sw = (name: "is_published" | "is_featured", title: string, sub: string) => (
    <label className="ed-sw">
      <span><b>{title}</b><small>{sub}</small></span>
      <input type="checkbox" role="switch" className="sw" name={name} form={FORM} defaultChecked={row ? !!row[name] : name === "is_published"} />
    </label>
  );

  return (
    <>
      <Link className="back" href="/admin/projects"><Ic.back /> All projects</Link>
      <header className="fd-head ed-head">
        <div>
          <p className="kick">{isNew ? "New project" : "Editing project"}</p>
          <h1>{row?.name_en || "New project"}</h1>
          {row && <p className="help">{[dev, [row.district, area].filter(Boolean).join(", "), `last saved ${saved}`].filter(Boolean).join(" · ")}</p>}
        </div>
        <div className="actions" style={{ paddingTop: 0 }}>
          {row && (
            <Link className="btn light" href={`/en/projects/${row.slug}${row.is_published ? "" : "?preview=1"}`} target="_blank">
              <Ic.eye /> {row.is_published ? "View" : "Preview"}
            </Link>
          )}
          <SaveButton key={JSON.stringify(sp)} form={FORM} label={isNew ? "Create project" : "Save changes"} />
        </div>
      </header>
      <Flash sp={sp} />
      <EditorTabs tabs={tabs} storeKey={`pe-tab-${id}`} />

      <div className="ed-grid">
        <div className="ed-main">
          <form id={FORM} action={save}>
            <DirtyGuard />
            <div data-tab="basics">
              <section className="card ed-card">
                <h2>The basics</h2>
                <div className="fields ed-fields">{BASICS.map((n) => block(n))}</div>
                <p className="help">Leave the description empty and the website writes a short summary from the numbers.</p>
              </section>
              <section className="card ed-card">
                <h2>The numbers</h2>
                <div className="fields ed-fields ed-3">{NUMBERS.map((n) => block(n))}</div>
                <p className="help">With &ldquo;Update from the price sheets&rdquo; on (Units &amp; prices), each upload refreshes the starting price, down payment, years and delivery.</p>
              </section>
              {extra.length > 0 && (
                <section className="card ed-card">
                  <h2>More</h2>
                  <div className="fields ed-fields">{extra.map((f) => block(f))}</div>
                </section>
              )}
            </div>
            <div data-tab="photos" hidden>
              <section className="card ed-card">
                <h2>Photos</h2>
                <div className="fields ed-fields">{block("cover_image_url")}{block("gallery")}</div>
              </section>
              <section className="card ed-card">
                <h2>Files</h2>
                <div className="fields ed-fields">{block("brochure_url")}{block("master_plan_url")}</div>
                <p className="help">The brochure and master plan can be downloaded from the project page. To place a master plan on the satellite map, use <Link href="/admin/master-plans">Master plans</Link>.</p>
              </section>
            </div>
            <div data-tab="location" hidden>
              <section className="card ed-card">
                <h2>On the map</h2>
                <div className="fields ed-fields">{block("latitude")}{block("longitude")}</div>
                {row?.latitude != null && row?.longitude != null && (
                  <p className="help"><a href={`https://www.google.com/maps?q=${row.latitude},${row.longitude}`} target="_blank" rel="noreferrer">Check the spot in Google Maps ↗</a></p>
                )}
              </section>
              <section className="card ed-card">
                <h2>Nearby &amp; amenities</h2>
                <div className="fields ed-fields">{["nearby_en", "nearby_ar", "amenities_en", "amenities_ar"].map((n) => block(n))}</div>
                <p className="help">One per line. For nearby places add the minutes after a bar, like: <i>Cairo Airport | 25</i>.</p>
              </section>
            </div>
          </form>

          {row && (
            <>
              <div data-tab="units" hidden>
                <section className="card ed-card">
                  <h2>From the price sheets</h2>
                  {market ? (
                    <p className="ed-p">
                      <b>{fmtInt(market.units)}</b> unit {market.units === 1 ? "type" : "types"} with prices come from the uploaded sheets as <b>{market.name}</b>.
                      Partners see them all. <Link href={`/dashboard/market/${market.id}`}>See the partner view</Link> · <Link href="/admin/market-import">Upload new prices</Link>
                    </p>
                  ) : <p className="ed-p">This project isn&rsquo;t in the uploaded price sheets. Add unit types by hand below, or <Link href="/admin/market-import">upload a price sheet</Link>.</p>}
                  <div className="fields ed-fields">{block("market_sync", FORM)}</div>
                </section>
                <h2 className="ed-h">Unit types on the website</h2>
                <InlineRows
                  rows={units}
                  action={saveChildRows.bind(null, "project_units", id)}
                  addLabel="Add unit type" saveLabel="Save unit types"
                  cols={[
                    { name: "type_en", label: "Unit type (English)", required: true, width: 150 },
                    { name: "type_ar", label: "Unit type (Arabic)", dir: "rtl", width: 150 },
                    { name: "bedrooms", label: "Bedrooms", width: 90 },
                    { name: "size_from", label: "Size from (m²)", type: "number", width: 100 },
                    { name: "size_to", label: "Size to (m²)", type: "number", width: 100 },
                    { name: "price_from", label: "Starting price (EGP)", type: "number", width: 140 },
                  ]}
                />
              </div>
              <div data-tab="plans" hidden>
                <InlineRows
                  rows={plans}
                  action={saveChildRows.bind(null, "project_payment_plans", id)}
                  addLabel="Add payment plan" saveLabel="Save payment plans" highlight="Most chosen"
                  cols={[
                    { name: "name_en", label: "Plan name (English)", required: true, width: 150 },
                    { name: "name_ar", label: "Plan name (Arabic)", dir: "rtl", width: 150 },
                    { name: "down_payment_pct", label: "Down payment (%)", type: "number", width: 90 },
                    { name: "years", label: "Years", type: "number", width: 70 },
                    { name: "note_en", label: "Note (English)", width: 140 },
                    { name: "note_ar", label: "Note (Arabic)", dir: "rtl", width: 140 },
                  ]}
                />
                <p className="help">The note shows on the website when &ldquo;Years&rdquo; is empty (e.g. &ldquo;Cash&rdquo;). &ldquo;Most chosen&rdquo; highlights one plan.</p>
              </div>
              <div data-tab="partner" hidden>
                <p className="ed-p ed-lock"><Ic.user /> Only signed-in partners and admins see these. Never on the website or on offers sent to clients.</p>
                <div className="private card" style={{ padding: 0 }}>
                  <RecordForm resource={RESOURCES.project_private} row={priv} action={saveRecord.bind(null, "project_private", id, self)} submitLabel="Save partner-only details" />
                </div>
              </div>
            </>
          )}
        </div>

        <aside className="ed-side">
          <section className="card ed-web">
            <h2 className="lbl">On the website</h2>
            {sw("is_published", "Published", "Visible to visitors")}
            {sw("is_featured", "On the home page", "In “Selected this season”")}
            <label className="f">Web address
              <input name="slug" form={FORM} defaultValue={row?.slug ?? ""} dir="ltr" placeholder="made from the English name" />
            </label>
            {row && <p className="help ed-url" dir="ltr">doseinvestment.com/en/projects/{row.slug}</p>}
          </section>

          {row && (
            <section className="card ed-ready">
              <div className="ed-ready-h"><h2 className="lbl">Ready to publish</h2><b>{done} / {checks.length}</b></div>
              <div className="ed-meter" aria-hidden="true"><span style={{ width: `${(done / checks.length) * 100}%` }} /></div>
              <ul>
                {checks.map(([ok, t]) => (
                  <li key={t} className={ok ? "ok" : "no"}>{ok ? <Ic.check /> : <Ic.close />}<span>{t}<span className="sr-only">{ok ? ": done" : ": missing"}</span></span></li>
                ))}
              </ul>
            </section>
          )}

          {row && (
            <details className="ed-del">
              <summary>Delete this project…</summary>
              <form action={deleteRecord.bind(null, "projects", id)}>
                <p className="help">Its units, payment plans, master plan and partner-only details are deleted too. Leads about it are kept. To only hide it, switch off Published.</p>
                <label className="check"><input type="checkbox" name="confirm" value="yes" required />Yes, delete {row.name_en} permanently</label>
                <button className="btn danger sm" type="submit"><Ic.trash /> Delete</button>
              </form>
            </details>
          )}
        </aside>
      </div>
      <SaveBar key={JSON.stringify(sp)} form={FORM} />
    </>
  );
}
