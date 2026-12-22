"use client";
// Tabs for a long editor. Every panel stays in the page (so one form can span several tabs);
// the tabs only show and hide elements marked data-tab="…". The open tab is kept for the
// visit, so it is still open after saving. A required field left empty in a hidden tab opens that tab.
import { useCallback, useEffect, useState } from "react";

export function EditorTabs({ tabs, storeKey }: { tabs: { id: string; label: string }[]; storeKey: string }) {
  const [active, setActive] = useState(tabs[0].id);

  const show = useCallback((id: string) => {
    setActive(id);
    document.querySelectorAll<HTMLElement>("[data-tab]").forEach((el) => { el.hidden = el.dataset.tab !== id; });
    try { sessionStorage.setItem(storeKey, id); } catch {}
  }, [storeKey]);

  useEffect(() => {
    const fromHash = location.hash.slice(1);
    let saved = "";
    try { saved = sessionStorage.getItem(storeKey) ?? ""; } catch {}
    const start = [fromHash, saved].find((x) => tabs.some((t) => t.id === x));
    if (start) show(start);
    const onInvalid = (e: Event) => {
      const panel = (e.target as HTMLElement).closest<HTMLElement>("[data-tab]");
      if (panel?.hidden && panel.dataset.tab) show(panel.dataset.tab);
    };
    document.addEventListener("invalid", onInvalid, true);
    return () => document.removeEventListener("invalid", onInvalid, true);
  }, [show, storeKey, tabs]);

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const n = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!n) return;
    e.preventDefault();
    const dir = document.documentElement.dir === "rtl" ? -n : n;
    const next = tabs[(i + dir + tabs.length) % tabs.length];
    show(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  };

  return (
    <div className="pe-tabs" role="tablist" aria-label="Sections">
      {tabs.map((t, i) => (
        <button
          key={t.id} id={`tab-${t.id}`} type="button" role="tab" aria-selected={active === t.id} tabIndex={active === t.id ? 0 : -1}
          onClick={() => show(t.id)} onKeyDown={(e) => onKey(e, i)}
        >{t.label}</button>
      ))}
    </div>
  );
}
