"use client";
import dynamic from "next/dynamic";
import type { Pin } from "./ProjectsMap";

const ProjectsMap = dynamic(() => import("./ProjectsMap"), {
  ssr: false,
  loading: () => <div className="projects-map photo" aria-hidden="true" />,
});

export function MapView(props: { pins: Pin[]; dir: "ltr" | "rtl"; cta: string; label: string }) {
  return <ProjectsMap {...props} />;
}
