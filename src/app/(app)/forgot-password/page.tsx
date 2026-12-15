import Link from "next/link";
import { requestPasswordReset } from "@/lib/actions/account";
import { ForgotForm } from "@/components/admin/PasswordForm";

export const metadata = { title: "Forgot password · Dose Investment", robots: { index: false } };

const MESSAGES: Record<string, string> = {
  expired: "That reset link has expired or was already used. Ask for a new one below.",
};

export default async function ForgotPassword({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="login">
      <div className="card">
        <h1 style={{ fontSize: 20, textAlign: "center" }}>Forgot your password?</h1>
        <p className="sub" style={{ textAlign: "center", marginBottom: 20, fontSize: 13 }}>
          Enter the email you sign in with. We&rsquo;ll send a link to choose a new password.
        </p>
        {error && <p className="notice err" role="alert">{MESSAGES[error] ?? "Something went wrong. Try again."}</p>}
        <ForgotForm action={requestPasswordReset} />
        <p className="sub" style={{ textAlign: "center", marginTop: 16, fontSize: 13 }}><Link href="/login">← Back to sign in</Link></p>
      </div>
    </div>
  );
}
