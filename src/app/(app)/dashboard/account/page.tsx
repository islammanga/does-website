import { requireMember } from "@/lib/auth";
import { ContactForm, PasswordForm, SignOutOthers } from "@/components/admin/PasswordForm";
import { updateMyContact } from "@/lib/actions/account";

export const metadata = { title: "My account · Dose Investment" };

// My account (design: PortalAccount): the name and mobile printed on offers, and the password.
export default async function AccountPage() {
  const me = await requireMember();
  return (
    <>
      <p className="kick">My account</p>
      <h1>{me.full_name || me.email}</h1>
      <p className="sub ac-sub">{me.role === "admin" ? "Admin" : "Partner"} · {me.email}</p>
      <div className="ac">
        <section className="pp-card" aria-labelledby="ac-d">
          <h2 id="ac-d">Your details</h2>
          <ContactForm action={updateMyContact} name={me.full_name ?? ""} phone={me.phone ?? ""} email={me.email} />
        </section>
        <section className="pp-card" aria-labelledby="ac-p">
          <h2 id="ac-p">Password</h2>
          <PasswordForm mode="change" />
          <SignOutOthers />
        </section>
      </div>
    </>
  );
}
