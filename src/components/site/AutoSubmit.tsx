"use client";
// Put inside a plain <form>: when one of its dropdowns changes, submit the form.
// Without JavaScript the form still works through its own submit button.
import { useEffect, useRef } from "react";

export function AutoSubmit() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const onChange = (e: Event) => { if (e.target instanceof HTMLSelectElement) form.requestSubmit(); };
    form.addEventListener("change", onChange);
    return () => form.removeEventListener("change", onChange);
  }, []);
  return <span ref={ref} hidden />;
}
