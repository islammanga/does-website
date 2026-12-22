"use client";
// Wraps the news ticker and the header. On the Home page they sit over the hero photo,
// with the logo in the middle (design/source/Home.dc.html).
import { usePathname } from "next/navigation";

export function TopShell({ locale, children }: { locale: string; children: React.ReactNode }) {
  const home = usePathname() === `/${locale}`;
  return <div className={`site-top${home ? " is-home" : ""}`}>{children}</div>;
}
