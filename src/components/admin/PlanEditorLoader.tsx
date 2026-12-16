"use client";
// Loads the alignment screen only in the browser (the map can't run on the server).
import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type { PlanEditor } from "./PlanEditor";

const Editor = dynamic(() => import("./PlanEditor").then((m) => m.PlanEditor), {
  ssr: false,
  loading: () => <div className="pe-loading" aria-hidden="true" />,
});

export function PlanEditorLoader(props: ComponentProps<typeof PlanEditor>) {
  return <Editor {...props} />;
}
