import { SideNav, TabBar, type NavItem } from "./SideNav";
import { Toast } from "./Toast";
import { signOut } from "@/lib/admin/actions";
import type { Profile } from "@/lib/auth";
import { NAV, PARTNER_NAV } from "@/lib/admin/resources";
import { serverClient } from "@/lib/supabase/server";
import { Ic } from "./PortalIcons";

export const initials = (p: { full_name?: string | null; email?: string | null }) =>
  (p.full_name || p.email || "?").trim().split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

// The portal frame for partners and admins (design: PortalFind / Admin*).
// Desktop: dark sidebar with the partner links, then the Admin links for admins only.
// Phone: dark top bar (logo + account menu) and a bottom tab bar Find · Saved · Offers · Account.
export async function Shell({ profile, children }: { profile: Profile; children: React.ReactNode }) {
  const supa = await serverClient();
  const admin = profile.role === "admin";
  const [{ count: stars }, leads] = await Promise.all([
    supa.from("favorites").select("market_project_id", { count: "exact", head: true }),
    admin ? supa.from("leads").select("id", { count: "exact", head: true }).eq("status", "new") : Promise.resolve({ count: 0 }),
  ]);
  const partner: NavItem[] = PARTNER_NAV.map((n) => ({ ...n, badge: n.icon === "star" ? stars ?? 0 : undefined, badgeLabel: "saved" }));
  const adminNav: NavItem[] = admin ? NAV.map((n) => ({ ...n, badge: n.href === "/admin/leads" ? leads.count ?? 0 : undefined, badgeLabel: "new" })) : [];
  const name = profile.full_name || profile.email || "";
  const role = admin ? "Admin" : "Partner";
  const who = (
    <div className="pt-me">
      <span className="pt-av" aria-hidden="true">{initials(profile)}</span>
      <span className="pt-me-t"><b>{name}</b><small>{role}</small></span>
      <form action={signOut}>
        <button className="pt-out" type="submit" aria-label="Sign out" title="Sign out"><Ic.logout /></button>
      </form>
    </div>
  );

  return (
    <div className="shell">
      <aside className="side" aria-label="Portal">
        <a className="pt-brand" href="/dashboard" aria-label="Dose Investment partner portal">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/dose-logo-gold.svg" alt="" width={95} height={37} />
          <small>Partner portal</small>
        </a>
        <SideNav items={partner} label="Partner" />
        {admin && <><p className="pt-navh" id="nav-admin">Admin</p><SideNav items={adminNav} label="Admin" /></>}
        <div className="pt-side-foot">
          <a className="pt-site" href="/en" target="_blank" rel="noopener"><Ic.globe /> View the website</a>
          {who}
        </div>
      </aside>

      <header className="pt-top">
        <a href="/dashboard" aria-label="Dose Investment partner portal">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/dose-logo-gold.svg" alt="" width={77} height={30} />
        </a>
        <details className="pt-acct">
          <summary><span className="pt-av" aria-hidden="true">{initials(profile)}</span><span className="sr-only">Menu</span></summary>
          <div className="pt-acct-menu">
            {admin && <><p className="pt-navh">Admin</p><SideNav items={adminNav} label="Admin" /></>}
            <a className="pt-site" href="/en" target="_blank" rel="noopener"><Ic.globe /> View the website</a>
            {who}
          </div>
        </details>
      </header>

      <main className="main" id="main">{children}</main>
      <TabBar items={partner} />
    </div>
  );
}

export function Flash({ sp }: { sp: Record<string, string | undefined> }) {
  if (sp.error) return <Toast kind="err" message={sp.error} />;
  if (sp.saved) return <Toast kind="ok" message={sp.saved === "password" ? "Password changed. Use the new one next time you sign in." : "Saved."} />;
  if (sp.deleted) return <Toast kind="ok" message="Deleted." />;
  return null;
}
