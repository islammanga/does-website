"use client";
import dynamic from "next/dynamic";
import type { MapPlan } from "@/lib/geo/plan";
import type { MapText, Pin } from "./PlanMap";

const PlanMap = dynamic(() => import("./PlanMap"), {
  ssr: false,
  loading: () => <div className="pmap-loading" aria-hidden="true" />,
});

export type { MapText, Pin };

export function MapView(props: {
  pins: Pin[]; plans: MapPlan[]; dir: "ltr" | "rtl"; cta: string; label: string; text: MapText; token?: string; variant?: "site" | "portal";
}) {
  return <PlanMap {...props} />;
}
