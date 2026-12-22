"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { MapPlan } from "@/lib/geo/plan";
import type { MapText, Pin } from "./PlanMap";

const PlanMap = dynamic(() => import("./PlanMap"), {
  ssr: false,
  loading: () => <div className="pmap-loading" aria-hidden="true" />,
});

export type { MapText, Pin };

type Props = {
  pins: Pin[]; plans: MapPlan[]; dir: "ltr" | "rtl"; cta: string; label: string; text: MapText; token?: string; variant?: "site" | "portal" | "full"; side?: boolean; focus?: string;
  /** Only load the map on screens at least this wide (the side map on Find); smaller screens get nothing. */
  minWidth?: number;
};

export function MapView({ minWidth, ...props }: Props) {
  const [wide, setWide] = useState(!minWidth);
  useEffect(() => {
    if (!minWidth) return;
    const mq = window.matchMedia(`(min-width: ${minWidth}px)`);
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [minWidth]);
  return wide ? <PlanMap {...props} /> : null;
}
