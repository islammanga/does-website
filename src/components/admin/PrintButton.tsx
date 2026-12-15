"use client";
// Opens the browser's print window (choose "Save as PDF"). With auto, once on load.
import { useEffect } from "react";

export function PrintButton({ auto = false, label = "Download PDF" }: { auto?: boolean; label?: string }) {
  useEffect(() => {
    if (!auto) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    // Wait for the web fonts, so the PDF never falls back to a system font.
    document.fonts.ready.then(() => { t = setTimeout(() => window.print(), 300); });
    return () => clearTimeout(t);
  }, [auto]);
  return <button type="button" className="btn gold" onClick={() => window.print()}>{label}</button>;
}
