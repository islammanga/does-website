"use client";
// Change-password form (My account) and new-password form (after the reset email).
import { useActionState, useState } from "react";
import { changePassword, setNewPassword, signOutOthers, type FormState } from "@/lib/actions/account";

export function PasswordForm({ mode }: { mode: "change" | "reset" }) {
  const [state, action, pending] = useActionState<FormState, FormData>(mode === "change" ? changePassword : setNewPassword, {});
  const [show, setShow] = useState(false);
  const type = show ? "text" : "password";
  return (
    <form action={action} className="pw-form" key={state.ok ? "done" : "form"}>
      {state.error && <p className="notice err" role="alert">{state.error}</p>}
      {state.ok && <p className="notice" role="status">{state.message}</p>}
      {mode === "change" && (
        <label className="f">Current password<input name="current" type={type} required autoComplete="current-password" /></label>
      )}
      <label className="f">New password<input name="password" type={type} required minLength={8} maxLength={72} autoComplete="new-password" aria-describedby="pw-help" /></label>
      <label className="f">New password again<input name="confirm" type={type} required minLength={8} maxLength={72} autoComplete="new-password" /></label>
      <p className="help" id="pw-help">At least 8 characters. A short sentence is easier to remember and harder to guess.</p>
      <label className="pw-show"><input type="checkbox" checked={show} onChange={(e) => setShow(e.currentTarget.checked)} /> Show passwords</label>
      <button className="btn gold" type="submit" disabled={pending}>
        {pending ? <><span className="spinner" aria-hidden="true" /> Saving…</> : mode === "change" ? "Change password" : "Save new password"}
      </button>
    </form>
  );
}

export function ForgotForm({ action }: { action: (s: FormState, f: FormData) => Promise<FormState> }) {
  const [state, run, pending] = useActionState<FormState, FormData>(action, {});
  if (state.ok) return <p className="notice" role="status">{state.message}</p>;
  return (
    <form action={run} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {state.error && <p className="notice err" role="alert">{state.error}</p>}
      <label className="f">Email<input name="email" type="email" required autoComplete="email" /></label>
      <button className="btn gold" type="submit" disabled={pending}>
        {pending ? <><span className="spinner" aria-hidden="true" /> Sending…</> : "Email me a reset link"}
      </button>
    </form>
  );
}

export function ContactForm({ action, name, phone, email }: { action: (s: FormState, f: FormData) => Promise<FormState>; name: string; phone: string; email?: string | null }) {
  const [state, run, pending] = useActionState<FormState, FormData>(action, {});
  const [n, setN] = useState(name);
  const [p, setP] = useState(phone);
  const ini = (n || email || "?").trim().split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  return (
    <form action={run} className="pw-form">
      {state.error && <p className="notice err" role="alert">{state.error}</p>}
      {state.ok && <p className="notice" role="status">{state.message}</p>}
      <label className="f">Name on your offers<input name="full_name" value={n} onChange={(e) => setN(e.currentTarget.value)} required minLength={2} maxLength={120} autoComplete="name" /></label>
      <label className="f">Mobile on your offers<input name="phone" type="tel" dir="ltr" value={p} onChange={(e) => setP(e.currentTarget.value)} maxLength={40} autoComplete="tel" placeholder="+20 1xx xxx xxxx" /></label>
      {email !== undefined && (
        <label className="f">Work email<input value={email ?? ""} readOnly aria-describedby="ac-em" /><small id="ac-em">Only an admin can change your email.</small></label>
      )}
      <div className="ac-card" aria-label="How clients see you">
        <span className="ofp-av" aria-hidden="true">{ini}</span>
        <div><b>{n || "Your name"}</b><span>Your advisor · <span dir="ltr">{p || "your mobile"}</span></span></div>
        <small>How clients see you</small>
      </div>
      <button className="btn" type="submit" disabled={pending}>
        {pending ? <><span className="spinner" aria-hidden="true" /> Saving…</> : "Save details"}
      </button>
    </form>
  );
}

export function SignOutOthers() {
  const [state, run, pending] = useActionState<FormState, FormData>(signOutOthers, {});
  return (
    <form action={run} className="ac-others">
      <div><b>Other devices</b><span>{state.ok ? state.message : "Signed in on another phone or computer? Sign it out."}</span></div>
      {state.error && <p className="notice err" role="alert">{state.error}</p>}
      <button className="btn light sm" type="submit" disabled={pending}>{pending ? "Signing out…" : "Sign out others"}</button>
    </form>
  );
}
