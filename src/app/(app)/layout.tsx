import type { Metadata } from "next";
import "./app.css";
import { NavProgress } from "@/components/NavProgress";
import { fontVars } from "@/lib/fonts";

export const metadata: Metadata = { title: "Dose Investment — Portal", robots: { index: false } };
export const dynamic = "force-dynamic";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVars}>
      <body><NavProgress />{children}</body>
    </html>
  );
}
