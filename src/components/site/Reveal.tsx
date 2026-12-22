"use client";
// Sections marked data-reveal rise into place the first time they come on screen.
// Nothing moves for visitors who ask for reduced motion, and without JavaScript
// everything simply shows (the hidden state is only added here).
import { useEffect } from "react";
import { usePathname } from "next/navigation";

export function Reveal() {
  const path = usePathname();
  useEffect(() => {
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = [...document.querySelectorAll<HTMLElement>("[data-reveal]")];
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.remove("pre"); io.unobserve(e.target); }
    }, { rootMargin: "0px 0px -12% 0px" });
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.top > window.innerHeight * 0.88) { el.classList.add("pre"); io.observe(el); }
    }
    return () => io.disconnect();
  }, [path]);
  return null;
}
