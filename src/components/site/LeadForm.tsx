"use client";
// Every visitor form uses the same four states (design/source/FormStates.dc.html):
// 1. details missing: a message under the field, never a pop-up;
// 2. security check: the button waits for Cloudflare Turnstile;
// 3. sending: spinner, the button can't be pressed twice;
// 4. couldn't send: a banner, the details stay filled in, and Try again + WhatsApp + Call.
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { submitLead, type LeadState } from "@/lib/actions/leads";
import type { Dict } from "@/lib/i18n";
import { Turnstile } from "./Turnstile";
import { WhatsAppIcon, PhoneIcon, CheckCircleIcon } from "./Icons";
import { telHref } from "@/lib/phone";

const CODES = ["+20", "+966", "+971", "+965", "+974", "+44", "+1"];

/** "+20" and "10 1234 5678" → "+20 10 1234 5678". A number typed with its own + or 00 is kept as it is. */
function fullPhone(code: string, local: string) {
  const n = local.trim();
  if (/^(\+|00)/.test(n)) return n;
  return `${code} ${n.replace(/^0+/, "")}`;
}

export function LeadForm({ t, projectId, unitTypes, source, withMessage = false, message, submitLabel, turnstileKey, reach, noBestTime = false, extra, onDone }: {
  t: Dict; /** Turnstile site key; without it there is no bot check. */ turnstileKey?: string; projectId?: string; unitTypes?: string[]; source: string; withMessage?: boolean;
  /** Sent with the lead when there is no message box, e.g. "Please send me the full price list." */
  message?: string; submitLabel?: string;
  /** WhatsApp number (digits) and phone number, offered when sending fails. */
  reach?: { wa?: string; tel?: string };
  /** Leave out the "best time to call" question. */ noBestTime?: boolean;
  /** More answers sent as hidden fields, e.g. the booking pop-up's choices. */ extra?: Record<string, string>;
  /** Called once the lead is saved, instead of showing the thank-you message here. */ onDone?: () => void;
}) {
  const [state, action, pending] = useActionState<LeadState, FormData>(submitLead, { ok: false });
  // Kept in state so nothing is lost when a send fails (React clears a form after its action).
  const [v, setV] = useState({ name: "", code: "+20", phone: "", email: "", unit: "", time: "", msg: "" });
  const [errs, setErrs] = useState<{ name?: boolean; phone?: boolean }>({});
  const [checked, setChecked] = useState(!turnstileKey);
  const id = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setV((o) => ({ ...o, [k]: e.target.value }));
    if (k === "name" || k === "phone") setErrs((o) => ({ ...o, [k]: false }));
  };

  useEffect(() => { if (state.ok) onDone?.(); }, [state.ok, onDone]);

  if (state.ok) {
    if (onDone) return null;
    return (
      <div className="form-done" role="status">
        <CheckCircleIcon />
        <b>{t.thanksTitle}</b>
        <p>{t.thanksBody}</p>
      </div>
    );
  }

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    const bad = { name: !v.name.trim(), phone: v.phone.replace(/\D/g, "").length < 7 };
    setErrs(bad);
    if (bad.name || bad.phone) {
      e.preventDefault();
      (bad.name ? nameRef : phoneRef).current?.focus();
    }
  };

  const failed = state.fail || state.check;
  const nameErr = errs.name || (state.error && !v.name.trim());
  const phoneErr = errs.phone || (state.error && !nameErr);
  const waiting = !checked && !pending;

  return (
    <form action={action} onSubmit={onSubmit} className="form" noValidate aria-busy={pending || undefined}>
      {failed && (
        <p className="form-banner" role="alert"><b aria-hidden="true">!</b><span>{state.check ? t.checkFailed : t.sendFailed}</span></p>
      )}
      <input type="hidden" name="project_id" value={projectId ?? ""} />
      <input type="hidden" name="source_page" value={source} />
      <input type="hidden" name="phone" value={v.phone.trim() ? fullPhone(v.code, v.phone) : ""} />
      {!withMessage && message && <input type="hidden" name="message" value={message} />}
      {extra && Object.entries(extra).map(([k, val]) => <input key={k} type="hidden" name={k} value={val} />)}
      {/* spam trap: real people never fill this in */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="sr-only" aria-hidden="true" />

      <label>{t.fullName}
        <input ref={nameRef} name="name" value={v.name} onChange={set("name")} placeholder={t.yourName} autoComplete="name"
          aria-invalid={nameErr || undefined} aria-describedby={nameErr ? `${id}-name` : undefined} />
      </label>
      {nameErr && <p className="field-error" id={`${id}-name`}>{t.errName}</p>}

      <div className="field-label" role="group" aria-labelledby={`${id}-lbl`}>
        <span id={`${id}-lbl`}>{t.mobileWa}</span>
        <div className="phone-row" dir="ltr">
          <select value={v.code} onChange={set("code")} aria-label={t.countryCode}>
            {CODES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <input ref={phoneRef} value={v.phone} onChange={set("phone")} type="tel" inputMode="tel" autoComplete="tel-national" placeholder="10 1234 5678"
            aria-labelledby={`${id}-lbl`} aria-invalid={phoneErr || undefined} aria-describedby={phoneErr ? `${id}-phone` : undefined} />
        </div>
      </div>
      {phoneErr && <p className="field-error" id={`${id}-phone`}>{t.errPhone}</p>}

      {withMessage && <label>{t.email}<input name="email" type="email" value={v.email} onChange={set("email")} autoComplete="email" dir="ltr" /></label>}
      {unitTypes && unitTypes.length > 0 && (
        <label>{t.unitType}
          <select name="unit_type" value={v.unit} onChange={set("unit")}><option value="">{t.any}</option>{unitTypes.map((u) => <option key={u}>{u}</option>)}</select>
        </label>
      )}
      {!withMessage && !noBestTime && (
        <label>{t.bestTime}
          <select name="best_time" value={v.time || t.morning} onChange={set("time")}><option>{t.morning}</option><option>{t.afternoon}</option><option>{t.evening}</option></select>
        </label>
      )}
      {withMessage && <label>{t.message}<textarea name="message" rows={5} value={v.msg} onChange={set("msg")} /></label>}
      {turnstileKey && <Turnstile siteKey={turnstileKey} lang={t.formLang} resetKey={state.n ?? 0} onChange={setChecked} />}

      <div className="form-actions">
        <button type="submit" className="btn btn--primary" disabled={pending || waiting} aria-disabled={pending || undefined}>
          {pending ? <><span className="spin" aria-hidden="true" />{t.sending}</>
            : waiting ? t.waitingCheck
            : failed ? t.tryAgain
            : submitLabel ?? (withMessage ? t.send : t.requestCall)}
        </button>
        {failed && (reach?.wa || reach?.tel) && (
          <div className="form-reach">
            {reach.wa && <a className="btn btn--outline-dark" href={`https://wa.me/${reach.wa}`} target="_blank" rel="noopener noreferrer"><WhatsAppIcon size={16} />{t.whatsapp}</a>}
            {reach.tel && <a className="btn btn--outline-dark" href={telHref(reach.tel)}><PhoneIcon size={16} />{t.call}</a>}
          </div>
        )}
        <p className="form-note">{t.neverShare}</p>
      </div>
      <p className="sr-only" role="status">{pending ? t.sending : ""}</p>
    </form>
  );
}
