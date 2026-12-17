import type { Metadata } from "next";
import "./app.css";
import { NavProgress } from "@/components/NavProgress";

export const metadata: Metadata = { title: "Dose Investment — Portal", robots: { index: false } };
export const dynamic = "force-dynamic";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600&family=Josefin+Sans:wght@300&family=Manrope:wght@400;600;700&display=swap" />
      </head>
      <body><NavProgress />{children}</body>
    </html>
  );
}
