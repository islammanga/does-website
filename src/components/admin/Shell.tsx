import { SideNav } from "./SideNav";
import { Toast } from "./Toast";
import { signOut } from "@/lib/admin/actions";
import type { Profile } from "@/lib/auth";

export function Shell({ profile, nav, label, children }: { profile: Profile; nav: { href: string; label: string; badge?: number; badgeLabel?: string }[]; label: string; children: React.ReactNode }) {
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
  if (sp.error) return <Toast kind="err" message={sp.error} />;
  if (sp.saved) return <Toast kind="ok" message={sp.saved === "password" ? "Password changed. Use the new one next time you sign in." : "Saved."} />;
  if (sp.deleted) return <Toast kind="ok" message="Deleted." />;
  return null;
}
