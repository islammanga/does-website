import { serverClient } from "@/lib/supabase/server";

export default async function ActivityPage() {
  const supa = await serverClient();
  const { data } = await supa.from("audit_log").select("*").order("created_at", { ascending: false }).limit(200);
  return (
    <>
      <header className="fd-head"><div><p className="kick">Admin</p><h1>Activity log</h1><p className="help">The last 200 changes, newest first. Times are in Cairo.</p></div></header>
      <div className="apl-card"><div className="scroll" tabIndex={0} role="region" aria-label="Activity log">
        <table className="apl-table">
          <thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">What</th><th scope="col">Section</th></tr></thead>
          <tbody>
            {(data ?? []).map((a) => (
              <tr key={a.id}>
                <td className="nowrap">{new Date(a.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" })}</td>
                <td>{a.user_email ?? (a.table_name === "leads" ? "Website visitor" : "System")}</td>
                <td><span className="tag">{a.action === "insert" ? "Added" : a.action === "update" ? "Changed" : a.action === "delete" ? "Removed" : a.action}</span></td>
                <td>{a.table_name.replace(/_/g, " ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div></div>
    </>
  );
}
