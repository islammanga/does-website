import { serverClient } from "@/lib/supabase/server";
import { createUser, updateUser } from "@/lib/admin/actions";
import { Flash } from "@/components/admin/Shell";

export default async function UsersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const supa = await serverClient();
  const { data: users } = await supa.from("profiles").select("*").order("created_at");
  return (
    <>
      <div className="top"><div><h1>User accounts</h1><p className="sub">There is no public sign-up. Every account is created here.</p></div></div>
      <Flash sp={sp} />
      <h2 style={{ marginTop: 0 }}>Create an account</h2>
      <form action={createUser} className="fields card">
        <label className="f half">Full name<input name="full_name" required /></label>
        <label className="f half">Email<input name="email" type="email" required dir="ltr" /></label>
        <label className="f half">Phone<small>Printed on the partner&rsquo;s proposal PDFs.</small><input name="phone" type="tel" dir="ltr" maxLength={40} placeholder="+20 100 000 0000" /></label>
        <label className="f half">Temporary password<small>At least 8 characters. Share it with the person privately.</small><input name="password" type="text" minLength={8} required dir="ltr" autoComplete="off" /></label>
        <label className="f half">Access<small>Partner: sees the dashboard. Admin: manages everything.</small>
          <select name="role"><option value="member">Partner (dashboard only)</option><option value="admin">Admin (full access)</option></select>
        </label>
        <div className="actions"><button className="btn gold" type="submit">Create account</button></div>
      </form>

      <h2>Existing accounts</h2>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {(users ?? []).map((u) => (
          <form key={u.id} action={updateUser.bind(null, u.id)} className="card" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 14, alignItems: "end" }}>
            <div><div style={{ fontWeight: 600 }}>{u.email}</div><div className="sub" style={{ fontSize: 12 }}>since {new Date(u.created_at).toLocaleDateString("en-GB")}</div></div>
            <label className="f">Name<input name="full_name" defaultValue={u.full_name ?? ""} /></label>
            <label className="f">Phone<input name="phone" type="tel" dir="ltr" maxLength={40} defaultValue={u.phone ?? ""} /></label>
            <label className="f">Access<select name="role" defaultValue={u.role}><option value="member">Partner</option><option value="admin">Admin</option></select></label>
            <label className="f">New password<input name="password" type="text" placeholder="leave empty to keep" minLength={8} dir="ltr" autoComplete="off" /></label>
            <label className="check"><input type="checkbox" name="is_active" defaultChecked={u.is_active} />Active</label>
            <button className="btn light" type="submit">Update</button>
          </form>
        ))}
      </div>
    </>
  );
}
