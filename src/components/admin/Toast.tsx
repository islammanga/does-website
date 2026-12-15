"use client";
// Pop-up message after saving/deleting. Removes ?saved / ?deleted / ?error from the
// address bar so a refresh doesn't show it again. Errors stay until closed.
import { useEffect, useState } from "react";

export function Toast({ kind, message }: { kind: "ok" | "err"; message: string }) {
  const [open, setOpen] = useState(true);
  useEffect(() => {
    const u = new URL(window.location.href);
    ["saved", "deleted", "error"].forEach((k) => u.searchParams.delete(k));
    window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
    if (kind === "ok") {
      const t = setTimeout(() => setOpen(false), 4000);
      return () => clearTimeout(t);
    }
  }, [kind]);
  if (!open) return null;
  return (
    <div className={`toast ${kind}`} role={kind === "err" ? "alert" : "status"}>
      <span>{message}</span>
      <button type="button" onClick={() => setOpen(false)} aria-label="Close message">×</button>
    </div>
  );
}
