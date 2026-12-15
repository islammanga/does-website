import { requireMember } from "@/lib/auth";
import { ContactForm, PasswordForm } from "@/components/admin/PasswordForm";
import { updateMyContact } from "@/lib/actions/account";

export default async function AccountPage() {
  const me = await requireMember();
  return (
    <>
      <div className="top"><div><h1>My account</h1><p className="sub">Your sign-in details.</p></div></div>
      <div className="acct">
        <section className="card">
          <h2>Details</h2>
          <dl className="mm-dl" style={{ marginBottom: 20 }}>
            <div><dt>Email (used to sign in)</dt><dd>{me.email}</dd></div>
            <div><dt>Account type</dt><dd>{me.role === "admin" ? "Administrator" : "Partner"}</dd></div>
          </dl>
          <ContactForm action={updateMyContact} name={me.full_name ?? ""} phone={me.phone ?? ""} />
          <p className="help">To change your email, ask the Dose team.</p>
        </section>
        <section className="card">
          <h2>Change password</h2>
          <PasswordForm mode="change" />
        </section>
      </div>
    </>
  );
}
