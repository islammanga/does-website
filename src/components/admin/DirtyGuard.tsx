"use client";
// Put inside a <form>: once anything is changed, warn before leaving the page
// (closing the tab, reloading, or clicking a link) until the form is saved.
import { useEffect, useRef } from "react";

const MSG = "You have unsaved changes. Leave this page without saving?";

export function DirtyGuard() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    let dirty = false;
    const mark = (e: Event) => { if ((e.target as HTMLElement)?.closest?.("[data-no-dirty]")) return; dirty = true; form.dataset.dirty = "1"; };
    const clean = () => { dirty = false; delete form.dataset.dirty; };
    const beforeUnload = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    // Next.js links don't fire beforeunload, so catch link clicks too.
    const onClick = (e: MouseEvent) => {
      if (!dirty || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = (e.target as HTMLElement).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.href.startsWith("javascript:")) return;
      if (form.contains(a)) return;
      if (!window.confirm(MSG)) { e.preventDefault(); e.stopPropagation(); }
      else clean();
    };
    form.addEventListener("input", mark);
    form.addEventListener("change", mark);
    form.addEventListener("submit", clean);
    form.addEventListener("dirty", mark); // fired by custom widgets (photo order, rows)
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      form.removeEventListener("input", mark);
      form.removeEventListener("change", mark);
      form.removeEventListener("submit", clean);
      form.removeEventListener("dirty", mark);
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, []);
  return <span ref={ref} hidden />;
}

/** Lets a custom widget tell the form it changed. */
export function markDirty(el: Element | null) {
  el?.closest("form")?.dispatchEvent(new Event("dirty"));
}
