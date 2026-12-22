import Link from "next/link";
import { requestPasswordReset } from "@/lib/actions/account";
import { ForgotForm } from "@/components/admin/PasswordForm";
import { AuthFrame } from "@/components/admin/AuthFrame";

export const metadata = { title: "Forgot password · Dose Investment", robots: { index: false } };

const MESSAGES: Record<string, string> = {
  expired: "That reset link has expired or was already used. Ask for a new one below.",
};

export default async function ForgotPassword({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <AuthFrame title="Forgot your password?" sub={<>Enter the email you sign in with. We&rsquo;ll send a link to choose a new password.</>}>
      {error && <p className="notice err" role="alert">{MESSAGES[error] ?? "Something went wrong. Try again."}</p>}
      <ForgotForm action={requestPasswordReset} />
      <p className="au-foot"><Link href="/login">← Back to sign in</Link></p>
    </AuthFrame>
  );
}
