"use client";
// A thin bar across the top of the screen while the next page (or a filtered list) loads,
// so a slow connection never looks like a frozen site. Used by the public site and the portal.
//
// Starts on a click on a link to another page of this site, on a GET form being sent
// (filters, search) and on back/forward; ends when the address changes. Quick loads (under
// 120 ms) never show it. It is only a visual cue, so screen readers skip it.
import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

type Phase = "idle" | "start" | "loading" | "done";
const SHOW_AFTER = 120; // ms
const GIVE_UP = 12000; // ms: hide even if the page never changed (e.g. the load failed)

function Bar() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [phase, setPhase] = useState<Phase>("idle");
  const timers = useRef<number[]>([]);
  const active = useRef(false);

  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };

  const start = () => {
    if (active.current) return;
    active.current = true;
    clear();
    later(() => {
      setPhase("start"); // width 0, no transition…
      requestAnimationFrame(() => requestAnimationFrame(() => setPhase("loading"))); // …then grow slowly
    }, SHOW_AFTER);
    later(finish, GIVE_UP);
  };

  const finish = () => {
    if (!active.current) return;
    active.current = false;
    clear();
    setPhase((p) => (p === "idle" ? "idle" : "done"));
    later(() => setPhase("idle"), 500);
  };

  // The address changed: the new page is on screen.
  const key = `${pathname}?${search.toString()}`;
  const shown = useRef(key);
  shown.current = key;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    finish();
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const sameSite = (href: string) => {
      const url = new URL(href, location.href);
      if (url.origin !== location.origin) return null;
      return url;
    };
    const isNewAddress = (url: URL) => url.pathname !== location.pathname || url.search !== location.search;

    // A click or form is noted on its way in (capture) and the bar starts only if the event
    // gets all the way back out (bubble) not stopped: a handler that cancels it, such as
    // "You have unsaved changes" → Cancel, stops it on the way.
    let pending: Event | null = null;
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = sameSite(a.href);
      if (url && isNewAddress(url)) pending = e;
    };
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement;
      if ((form.getAttribute("method") ?? "get").toLowerCase() !== "get") return;
      const url = sameSite(form.action || location.href);
      if (!url) return;
      // Sent with nothing changed: the address stays the same, so there is nothing to wait for.
      const query = new URLSearchParams(new FormData(form, e.submitter) as unknown as Record<string, string>).toString();
      if (url.pathname === location.pathname && query === location.search.slice(1)) return;
      pending = e;
    };
    const settle = (e: Event) => {
      if (pending !== e) return;
      pending = null;
      // A link's own click handler cancels the browser's default to load the page itself, so only
      // a cancelled form counts.
      if (e.type === "submit" && e.defaultPrevented) return;
      start();
    };
    // Back/forward to another page (not just another spot on the same page).
    const onPop = () => { if (`${location.pathname}?${location.search.slice(1)}` !== shown.current) start(); };

    window.addEventListener("click", onClick, true);
    window.addEventListener("submit", onSubmit, true);
    window.addEventListener("click", settle);
    window.addEventListener("submit", settle);
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("click", settle);
      window.removeEventListener("submit", settle);
      window.removeEventListener("popstate", onPop);
      clear();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === "idle") return null;
  return (
    <div className="nav-progress" data-phase={phase} aria-hidden="true">
      <i />
    </div>
  );
}

/** Put once in a layout. `useSearchParams` needs the Suspense boundary. */
export function NavProgress() {
  return (
    <Suspense fallback={null}>
      <Bar />
    </Suspense>
  );
}
