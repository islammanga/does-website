"use client";
// Save button and "unsaved changes" bar for a form that also has fields outside it
// (inputs joined with form="…"). Changes to those fields count as changes to the form.
import { useEffect, useState } from "react";

function useFormState(formId: string) {
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form) return;
    const onInput = (e: Event) => {
      const t = e.target as HTMLInputElement;
      if (t?.closest?.("[data-no-dirty]")) return;
      if (t?.form === form) {
        setDirty(true);
        if (!form.contains(t)) form.dispatchEvent(new Event("dirty")); // so the leave-page warning knows too
      }
    };
    const onDirty = () => setDirty(true);
    const onSubmit = () => { setSaving(true); setDirty(false); };
    document.addEventListener("input", onInput, true);
    document.addEventListener("change", onInput, true);
    form.addEventListener("dirty", onDirty);
    form.addEventListener("submit", onSubmit);
    return () => {
      document.removeEventListener("input", onInput, true);
      document.removeEventListener("change", onInput, true);
      form.removeEventListener("dirty", onDirty);
      form.removeEventListener("submit", onSubmit);
    };
  }, [formId]);
  return { dirty, saving };
}

const busyCheck = (e: React.MouseEvent<HTMLButtonElement>) => {
  if (e.currentTarget.form?.hasAttribute("data-busy")) {
    e.preventDefault();
    window.alert("Photos are still being prepared. Wait a moment, then click Save again.");
  }
};

export function SaveButton({ form, label = "Save changes", className = "btn gold" }: { form: string; label?: string; className?: string }) {
  const { saving } = useFormState(form);
  return (
    <button type="submit" form={form} className={className} disabled={saving} aria-disabled={saving} onClick={busyCheck}>
      {saving && <span className="spinner" aria-hidden="true" />}{saving ? "Saving…" : label}
    </button>
  );
}

export function SaveBar({ form }: { form: string }) {
  const { dirty, saving } = useFormState(form);
  if (!dirty && !saving) return null;
  return (
    <div className="selbar pe-bar" role="status">
      <p className="selbar-t">{saving ? "Saving your changes…" : "You have unsaved changes"}</p>
      <button type="submit" form={form} className="btn gold" disabled={saving} onClick={busyCheck}>
        {saving && <span className="spinner" aria-hidden="true" />}{saving ? "Saving…" : "Save changes"}
      </button>
    </div>
  );
}
