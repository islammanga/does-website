"use client";
// Shown while a page loads (design/source/Loader.dc.html). It fades in only after a short wait,
// so quick page changes never flash it.
import { useParams } from "next/navigation";

export function Loader() {
  const ar = useParams()?.locale === "ar";
  return (
    <div className="ld" role="status" aria-live="polite">
      <div className="ld-ring" aria-hidden="true" />
      <img src="/brand/dose-logo-gold.svg" alt="" width={182} height={71} />
      <span className="ld-bar" aria-hidden="true"><i /></span>
      <span className="ld-txt">{ar ? "نقيس الجرعة المناسبة…" : "Measuring the right dose…"}</span>
    </div>
  );
}
