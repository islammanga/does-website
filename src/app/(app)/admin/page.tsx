import Link from "next/link";
import { serverClient } from "@/lib/supabase/server";
import { Flash } from "@/components/admin/Shell";

export default async function AdminHome({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const supa = await serverClient();
  const count = async (table: string, f?: (q: any) => any) => {
    let q = supa.from(table).select("*", { count: "exact", head: true });
    if (f) q = f(q);
    return (await q).count ?? 0;
  };
  const [projects, developers, areas, newLeads, users, market] = await Promise.all([
    count("projects"), count("developers"), count("areas"), count("leads", (q) => q.eq("status", "new")), count("profiles"), count("market_projects"),
  ]);
  const tiles = [
    ["New leads", newLeads, "/admin/leads"], ["Projects", projects, "/admin/projects"], ["Developers", developers, "/admin/developers"],
    ["Areas", areas, "/admin/areas"], ["User accounts", users, "/admin/users"], ["Market map projects", market, "/admin/market-import"],
  ] as const;
  return (
    <>
      <Flash sp={sp} />
      <div className="top"><div><h1>Overview</h1><p className="sub">Everything on the website is edited from here.</p></div></div>
      <div className="grid">
        {tiles.map(([l, n, href]) => (
          <Link key={href} href={href} className="card stat" style={{ textDecoration: "none" }}><b>{n}</b><span>{l}</span></Link>
        ))}
      </div>
      <h2>Quick links</h2>
      <div className="actions">
        <Link className="btn" href="/admin/projects/new">Add a project</Link>
        <Link className="btn light" href="/admin/news_items/new">Add a news line</Link>
        <Link className="btn light" href="/admin/settings">WhatsApp &amp; phone numbers</Link>
        <Link className="btn light" href="/admin/users">Create an account</Link>
      </div>
    </>
  );
}
