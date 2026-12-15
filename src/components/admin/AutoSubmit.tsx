"use client";
// Inside a GET filter form: submit when a dropdown changes.
import { useEffect, useRef } from "react";

export function AutoSubmit() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const on = (e: Event) => { if (e.target instanceof HTMLSelectElement) form.requestSubmit(); };
    form.addEventListener("change", on);
    return () => form.removeEventListener("change", on);
  }, []);
  return <span ref={ref} hidden />;
}
