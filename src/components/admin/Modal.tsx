"use client";
// A button that opens a native <dialog> (focus is kept inside, Esc closes it).
// Buttons inside marked data-close close it.
import { useRef } from "react";
import { Ic } from "./PortalIcons";

export function Modal({ label, title, className = "btn gold", icon, ariaLabel, children }: {
  label: React.ReactNode; title: string; className?: string; icon?: React.ReactNode; ariaLabel?: string; children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className={className} aria-label={ariaLabel} onClick={() => ref.current?.showModal()}>{icon}{label}</button>
      <dialog
        ref={ref} className="md" aria-label={title}
        onClick={(e) => {
          const t = e.target as HTMLElement;
          if (t === ref.current || t.closest("[data-close]")) ref.current?.close();
        }}
      >
        <div className="md-in">
          <div className="md-h">
            <h2>{title}</h2>
            <button type="button" className="md-x" data-close aria-label="Close"><Ic.close /></button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}
