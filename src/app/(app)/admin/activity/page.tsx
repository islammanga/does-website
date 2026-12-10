import { serverClient } from "@/lib/supabase/server";

export default async function ActivityPage() {
  const supa = await serverClient();
  const { data } = await supa.from("audit_log").select("*").order("created_at", { ascending: false }).limit(200);
  return (
    <>
      <div className="top"><div><h1>Activity log</h1><p className="sub">The last 200 changes, newest first.</p></div></div>
      <div className="scroll">
        <table>
          <thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">What</th><th scope="col">Section</th></tr></thead>
          <tbody>
            {(data ?? []).map((a) => (
              <tr key={a.id}>
                <td>{new Date(a.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</td>
                <td>{a.user_email ?? (a.table_name === "leads" ? "Website visitor" : "System")}</td>
                <td><span className="badge">{a.action}</span></td>
                <td>{a.table_name.replace(/_/g, " ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
