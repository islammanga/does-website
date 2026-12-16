"use client";
import { useActionState } from "react";
import { submitLead, type LeadState } from "@/lib/actions/leads";
import type { Dict } from "@/lib/i18n";
import { Turnstile } from "./Turnstile";

export function LeadForm({ t, projectId, unitTypes, source, withMessage = false, message, submitLabel, turnstileKey }: {
  t: Dict; /** Turnstile site key; without it there is no bot check. */ turnstileKey?: string; projectId?: string; unitTypes?: string[]; source: string; withMessage?: boolean;
  /** Sent with the lead when there is no message box, e.g. "Please send me the full price list." */
  message?: string; submitLabel?: string;
}) {
  const [state, action, pending] = useActionState<LeadState, FormData>(submitLead, { ok: false });
  if (state.ok) return <p className="notice" role="status">{t.thanks}</p>;
  return (
    <form action={action} className="form">
      {state.error && <p className="notice err" role="alert">{t.formError}</p>}
      {state.check && <p className="notice err" role="alert">{t.formCheck}</p>}
      {state.fail && <p className="notice err" role="alert">{t.formFail}</p>}
      <input type="hidden" name="project_id" value={projectId ?? ""} />
      <input type="hidden" name="source_page" value={source} />
      {!withMessage && message && <input type="hidden" name="message" value={message} />}
      {/* spam trap: real people never fill this in */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="sr-only" aria-hidden="true" />
      <label>{t.fullName}<input name="name" required autoComplete="name" /></label>
      <label>{t.phone}<input name="phone" type="tel" required autoComplete="tel" dir="ltr" /></label>
      {withMessage && <label>{t.email}<input name="email" type="email" autoComplete="email" dir="ltr" /></label>}
      {unitTypes && unitTypes.length > 0 && (
        <label>{t.unitType}
          <select name="unit_type"><option value="">{t.any}</option>{unitTypes.map((u) => <option key={u}>{u}</option>)}</select>
        </label>
      )}
      {!withMessage && (
        <label>{t.bestTime}
          <select name="best_time"><option>{t.morning}</option><option>{t.afternoon}</option><option>{t.evening}</option></select>
        </label>
      )}
      {withMessage && <label>{t.message}<textarea name="message" rows={5} /></label>}
      {turnstileKey && <Turnstile siteKey={turnstileKey} lang={t.formLang} resetKey={state.n ?? 0} />}
      <button type="submit" className="btn btn-gold" disabled={pending} style={{ marginTop: 6 }}>
        {submitLabel ?? (withMessage ? t.send : t.requestCall)}
      </button>
    </form>
  );
}
