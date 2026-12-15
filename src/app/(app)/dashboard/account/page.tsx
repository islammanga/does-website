import { requireMember } from "@/lib/auth";
import { PasswordForm } from "@/components/admin/PasswordForm";

export default async function AccountPage() {
  const me = await requireMember();
  return (
    <>
      <div className="top"><div><h1>My account</h1><p className="sub">Your sign-in details.</p></div></div>
      <div className="acct">
        <section className="card">
          <h2>Details</h2>
          <dl className="mm-dl">
            <div><dt>Name</dt><dd>{me.full_name || "—"}</dd></div>
            <div><dt>Email (used to sign in)</dt><dd>{me.email}</dd></div>
            <div><dt>Account type</dt><dd>{me.role === "admin" ? "Administrator" : "Partner"}</dd></div>
          </dl>
          <p className="help">To change your name or email, ask the Dose team.</p>
        </section>
        <section className="card">
          <h2>Change password</h2>
          <PasswordForm mode="change" />
        </section>
      </div>
    </>
  );
}
