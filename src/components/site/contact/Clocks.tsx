"use client";
// "We call you at your time": the time now in Cairo and three cities where many clients live.
// Drawn after the page loads (the server can't know the visitor's minute), then every 30 seconds.
import { useEffect, useState } from "react";
import type { Locale } from "@/lib/i18n";

export function Clocks({ cities, locale }: { cities: { name: string; note: string; tz: string }[]; locale: Locale }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);
  return (
    <ul className="clk-grid">
      {cities.map((c) => {
        let h = 0, m = 0, text = "––:––";
        if (now) {
          const parts = new Intl.DateTimeFormat("en-GB", { timeZone: c.tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
          h = Number(parts.find((x) => x.type === "hour")?.value ?? 0);
          m = Number(parts.find((x) => x.type === "minute")?.value ?? 0);
          text = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { timeZone: c.tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(now);
        }
        const ha = ((h % 12) + m / 60) * 30, ma = m * 6;
        return (
          <li key={c.tz} className="clk">
            <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
              <circle cx="32" cy="32" r="30" fill="#F6F1E8" stroke="#D9C9B0" />
              {now && <>
                <line x1="32" y1="32" x2="32" y2="17" stroke="#1A1714" strokeWidth="2" strokeLinecap="round" transform={`rotate(${ha} 32 32)`} />
                <line x1="32" y1="32" x2="32" y2="10" stroke="#8E5328" strokeWidth="1.4" strokeLinecap="round" transform={`rotate(${ma} 32 32)`} />
              </>}
              <circle cx="32" cy="32" r="2" fill="#1A1714" />
            </svg>
            <span><b>{c.name}</b><span className="num" dir="ltr">{text}</span> · {c.note}</span>
          </li>
        );
      })}
    </ul>
  );
}
