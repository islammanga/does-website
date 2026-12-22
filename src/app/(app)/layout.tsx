import type { Metadata } from "next";
import "./app.css";
import { NavProgress } from "@/components/NavProgress";

export const metadata: Metadata = { title: "Dose Investment — Portal", robots: { index: false } };
export const dynamic = "force-dynamic";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;1,300;1,400&family=Outfit:wght@300;400;500;600&family=Amiri:wght@400&family=IBM+Plex+Sans+Arabic:wght@400;500;600&display=swap" />
      </head>
      <body><NavProgress />{children}</body>
    </html>
  );
}
