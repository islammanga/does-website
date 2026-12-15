"use client";
// Save button that is disabled while the form is being sent, so it can't be clicked twice.
// Says "Uploading…" when photos or files are attached, and waits for photos still being prepared.
import { useState } from "react";
import { useFormStatus } from "react-dom";

export function SubmitButton({ label, pendingLabel = "Saving…", className = "btn gold" }: { label: string; pendingLabel?: string; className?: string }) {
  const { pending } = useFormStatus();
  const [text, setText] = useState(pendingLabel);
  const onClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const form = e.currentTarget.form;
    if (!form) return;
    if (form.hasAttribute("data-busy")) {
      e.preventDefault();
      window.alert("Photos are still being prepared. Wait a moment, then click Save again.");
      return;
    }
    const files = [...form.querySelectorAll<HTMLInputElement>('input[type="file"]')].reduce((n, i) => n + (i.files?.length ?? 0), 0);
    setText(files ? `Uploading ${files} file${files > 1 ? "s" : ""}…` : pendingLabel);
  };
  return (
    <button className={className} type="submit" disabled={pending} aria-disabled={pending} onClick={onClick}>
      {pending && <span className="spinner" aria-hidden="true" />}
      {pending ? text : label}
    </button>
  );
}
