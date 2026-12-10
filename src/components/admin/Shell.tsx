import { SideNav } from "./SideNav";
import { signOut } from "@/lib/admin/actions";
import type { Profile } from "@/lib/auth";

export function Shell({ profile, nav, label, children }: { profile: Profile; nav: { href: string; label: string }[]; label: string; children: React.ReactNode }) {
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">DOSE<small>{label}</small></div>
        <SideNav items={nav} />
        <form action={signOut}>
          <div style={{ fontSize: 12, color: "#8c8473", marginBottom: 6 }}>{profile.email}</div>
          <button className="btn link" type="submit">Sign out</button>
        </form>
        <div style={{ padding: "0 24px" }}><a href="/" style={{ padding: 0, fontSize: 13, color: "#8c8473" }}>View website ↗</a></div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}

export function Flash({ sp }: { sp: Record<string, string | undefined> }) {
  if (sp.error) return <p className="notice err" role="alert">{sp.error}</p>;
  if (sp.saved) return <p className="notice" role="status">Saved.</p>;
  if (sp.deleted) return <p className="notice" role="status">Deleted.</p>;
  return null;
}
