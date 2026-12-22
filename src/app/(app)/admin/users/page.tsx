import { requireAdmin } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { createUser, setUserActive, updateUser } from "@/lib/admin/actions";
import { Flash, initials } from "@/components/admin/Shell";
import { Ic } from "@/components/admin/PortalIcons";
import { Modal } from "@/components/admin/Modal";
import { SubmitButton } from "@/components/admin/SubmitButton";
import { ToggleSwitch } from "@/components/admin/ProjectsTable";
import { when } from "@/lib/when";

export const metadata = { title: "Team accounts · Dose Investment" };

function RolePick({ value }: { value?: string }) {
  return (
    <fieldset className="tm-roles">
      <legend className="lbl">Role</legend>
      <label className="pick-btn tm-role"><input type="radio" name="role" value="member" defaultChecked={value !== "admin"} /><b>Partner</b><small>Sees every project, price and document. Sends offers. Edits nothing.</small></label>
      <label className="pick-btn tm-role"><input type="radio" name="role" value="admin" defaultChecked={value === "admin"} /><b>Admin</b><small>Can also change the website, prices, leads and accounts.</small></label>
    </fieldset>
  );
}

// Team accounts (design: AdminTeam). There is no public sign-up: every account is made here.
export default async function UsersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const me = await requireAdmin();
  const supa = await serverClient();
  const [{ data: users }, { data: offers }, auth] = await Promise.all([
    supa.from("profiles").select("*").order("created_at"),
    supa.from("offers").select("created_by").limit(5000),
    // Account management: the service key reads when each person last signed in.
    adminClient().auth.admin.listUsers({ perPage: 200 }),
  ]);
  const sent = new Map<string, number>();
  for (const o of offers ?? []) if (o.created_by) sent.set(o.created_by, (sent.get(o.created_by) ?? 0) + 1);
  const lastIn = new Map((auth.data?.users ?? []).map((u) => [u.id, u.last_sign_in_at ?? null]));
  const list = users ?? [];
  const admins = list.filter((u) => u.role === "admin").length;

  return (
    <>
      <header className="fd-head">
        <div><p className="kick">Admin · Team accounts</p><h1>Your team <span className="ld-week">· {list.length}</span></h1></div>
        <Modal label="Add a team member" title="Add a team member" icon={<Ic.plus />}>
          <form action={createUser} className="md-form">
            <div className="md-2">
              <label className="f">Full name<input name="full_name" required placeholder="e.g. Omar Adel" autoComplete="off" /></label>
              <label className="f">Mobile<input name="phone" type="tel" dir="ltr" maxLength={40} placeholder="+20 1xx xxx xxxx" autoComplete="off" /></label>
            </div>
            <label className="f">Work email<input name="email" type="email" required dir="ltr" placeholder="name@doseinvestment.com" autoComplete="off" /></label>
            <label className="f">Temporary password<small>At least 8 characters. Share it with them privately; they can change it in My account.</small>
              <input name="password" type="text" minLength={8} required dir="ltr" autoComplete="off" />
            </label>
            <RolePick />
            <p className="help md-note"><Ic.send /> No one can sign up by themselves. Their mobile is printed on the offers they send.</p>
            <div className="md-acts">
              <button type="button" className="btn light" data-close>Cancel</button>
              <SubmitButton label="Create the account" pendingLabel="Creating…" />
            </div>
          </form>
        </Modal>
      </header>
      <Flash sp={sp} />

      <div className="tm-cards">
        <div className="tm-card">
          <span className="ov-ic"><Ic.search /></span>
          <p><b>Partner · the sales team</b><small>Sees every project, price, master plan and document, and downloads them. Sends offers. Can&rsquo;t change anything.</small></p>
        </div>
        <div className="tm-card dark">
          <span className="ov-ic"><Ic.edit /></span>
          <p><b>Admin · {admins} {admins === 1 ? "person" : "people"}</b><small>Everything partners can do, plus editing the website, prices, leads and accounts.</small></p>
        </div>
      </div>

      <div className="apl-card">
        <div className="scroll">
          <table className="apl-table tm-table">
            <thead><tr><th>Name</th><th className="apl-opt">Email</th><th>Role</th><th className="apl-opt">Last active</th><th className="apl-opt">Offers sent</th><th>Active</th><th><span className="sr-only">Edit</span></th></tr></thead>
            <tbody>
              {list.map((u) => {
                const last = lastIn.get(u.id);
                const self = u.id === me.id;
                return (
                  <tr key={u.id}>
                    <td><div className="apl-name tm-name"><span className={`tm-av${u.role === "admin" ? "" : " p"}`} aria-hidden="true">{initials(u)}</span><b>{u.full_name || u.email}{self && <small> (you)</small>}</b></div></td>
                    <td className="apl-opt" dir="ltr">{u.email}</td>
                    <td><span className={`tag${u.role === "admin" ? " tag-dark" : ""}`}>{u.role === "admin" ? "Admin" : "Partner"}</span></td>
                    <td className="apl-opt nowrap apl-upd">{last ? when(last) : "Never"}</td>
                    <td className="apl-opt">{sent.get(u.id) ?? 0}</td>
                    <td><ToggleSwitch on={!!u.is_active} label={`${u.full_name || u.email} can sign in`} save={setUserActive.bind(null, u.id)} disabled={self} /></td>
                    <td className="end">
                      <Modal label="" title={`Edit ${u.full_name || u.email}`} className="apl-edit" icon={<Ic.edit />} ariaLabel={`Edit ${u.full_name || u.email}`}>
                        <form action={updateUser.bind(null, u.id)} className="md-form">
                          <p className="help" dir="ltr">{u.email} · since {new Date(u.created_at).toLocaleDateString("en-GB")}</p>
                          <div className="md-2">
                            <label className="f">Full name<input name="full_name" defaultValue={u.full_name ?? ""} /></label>
                            <label className="f">Mobile<input name="phone" type="tel" dir="ltr" maxLength={40} defaultValue={u.phone ?? ""} /></label>
                          </div>
                          <RolePick value={u.role} />
                          <label className="f">New password<small>Leave empty to keep the current one.</small><input name="password" type="text" minLength={8} dir="ltr" autoComplete="off" /></label>
                          <label className="check"><input type="checkbox" name="is_active" defaultChecked={u.is_active} disabled={self} />Active: can sign in</label>
                          {self && <input type="hidden" name="is_active" value="on" />}
                          <div className="md-acts">
                            <button type="button" className="btn light" data-close>Cancel</button>
                            <SubmitButton label="Save" />
                          </div>
                        </form>
                      </Modal>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="apl-foot"><p className="help">Switching an account off signs that person out at once. Their offers and notes stay.</p></div>
      </div>
    </>
  );
}
