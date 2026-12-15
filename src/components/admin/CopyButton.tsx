"use client";
import { useState } from "react";

export function CopyButton({ text, label = "Copy link" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="btn light" onClick={async () => {
      try { await navigator.clipboard.writeText(text); } catch { window.prompt("Copy this link:", text); }
      setDone(true); setTimeout(() => setDone(false), 2000);
    }}>
      <span aria-live="polite">{done ? "Copied" : label}</span>
    </button>
  );
}
