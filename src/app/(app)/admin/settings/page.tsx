import { requireAdmin } from "@/lib/auth";
import { RESOURCES, type Field } from "@/lib/admin/resources";
import { saveRecord } from "@/lib/admin/actions";
import { serverClient } from "@/lib/supabase/server";
import { Flash } from "@/components/admin/Shell";
import { Ic } from "@/components/admin/PortalIcons";
import { DirtyGuard } from "@/components/admin/DirtyGuard";
import { FieldBlock, refOptions } from "@/components/admin/RecordForm";
import { SaveBar, SaveButton } from "@/components/admin/SaveBar";

export const metadata = { title: "Site settings · Dose Investment" };

const FORM = "st-form";
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Site settings (design: AdminSettings): every setting in one form, one card per group, a menu of the groups.
export default async function Settings({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const r = RESOURCES.settings;
  const supa = await serverClient();
  const { data: row } = await supa.from(r.table).select("*").eq("id", 1).maybeSingle();
  const refs = await refOptions(r.fields);

  // Split the fields into sections at each field that starts a group.
  const sections: { title: string; fields: Field[] }[] = [];
  for (const f of r.fields) {
    if (f.group || !sections.length) sections.push({ title: f.group ?? "General", fields: [] });
    sections[sections.length - 1].fields.push(f);
  }

  return (
    <>
      <header className="fd-head">
        <div><p className="kick">Admin · Site settings</p><h1>Site settings</h1></div>
        <div className="actions" style={{ paddingTop: 0 }}>
          <a className="btn light" href="/en" target="_blank" rel="noreferrer"><Ic.globe /> View website</a>
          <SaveButton key={JSON.stringify(sp)} form={FORM} />
        </div>
      </header>
      <Flash sp={sp} />
      <div className="st-grid">
        <nav className="st-nav" aria-label="Sections">
          {sections.map((s) => <a key={s.title} href={`#st-${slug(s.title)}`}>{s.title}</a>)}
          <p className="help">Changes go live on the website when you save.</p>
        </nav>
        <form id={FORM} action={saveRecord.bind(null, "settings", "1", "/admin/settings")} className="st-form">
          <DirtyGuard />
          {sections.map((s) => (
            <section key={s.title} id={`st-${slug(s.title)}`} className="card pe-card">
              <h2>{s.title}</h2>
              <div className="fields pe-fields">
                {s.fields.map((f) => <FieldBlock key={f.name} f={f} v={row?.[f.name]} row={row} refs={refs} />)}
              </div>
            </section>
          ))}
        </form>
      </div>
      <SaveBar key={JSON.stringify(sp)} form={FORM} />
    </>
  );
}
