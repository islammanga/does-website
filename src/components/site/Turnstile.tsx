"use client";
// Cloudflare Turnstile (free bot check) inside a form. It adds a hidden field,
// cf-turnstile-response, that the server checks in submitLead. Most visitors see
// only a small "Success!" box; suspicious ones get a click-to-verify box.
import { useEffect, useRef } from "react";

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

type TurnstileApi = {
  render: (el: HTMLElement, o: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global { interface Window { turnstile?: TurnstileApi } }

let loading: Promise<void> | null = null;
function load(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC; s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { loading = null; reject(new Error("turnstile")); };
    document.head.appendChild(s);
  });
  return loading;
}

/** `resetKey` changes after each failed send, because a pass works only once.
 *  `onChange(true)` when the visitor has passed (the form's button then stops waiting). If the
 *  check can't load or errors, it also reports true, so the button never stays stuck: the
 *  server then refuses the send and the form says so. */
export function Turnstile({ siteKey, lang, resetKey, onChange }: { siteKey: string; lang: string; resetKey: number; onChange?: (ready: boolean) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const id = useRef<string | null>(null);
  const report = useRef(onChange);
  report.current = onChange;

  useEffect(() => {
    let gone = false;
    load().then(() => {
      if (gone || !box.current || !window.turnstile) return;
      id.current = window.turnstile.render(box.current, {
        sitekey: siteKey, theme: "dark", language: lang, size: "flexible",
        callback: () => report.current?.(true),
        "expired-callback": () => report.current?.(false),
        "error-callback": () => { report.current?.(true); },
      });
    }).catch(() => report.current?.(true));
    return () => {
      gone = true;
      if (id.current && window.turnstile) window.turnstile.remove(id.current);
      id.current = null;
    };
  }, [siteKey, lang]);

  useEffect(() => {
    if (resetKey && id.current && window.turnstile) { report.current?.(false); window.turnstile.reset(id.current); }
  }, [resetKey]);

  return <div ref={box} className="turnstile" />;
}
