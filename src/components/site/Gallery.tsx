"use client";
// Project photo grid + full-screen viewer. Uses the native <dialog>, which gives
// Esc-to-close and keeps keyboard focus inside while it is open. No library.
import { useCallback, useEffect, useRef, useState } from "react";

type Labels = { open: string; photo: string; of: string; close: string; prev: string; next: string; more: string };

export function Gallery({ images, name, dir, labels, fmt, all, children }: {
  images: string[]; name: string; dir: "ltr" | "rtl"; labels: Labels; fmt: string[];
  /** Text of an "All photos" button over the last photo. */ all?: string;
  /** Shown over the first photo, e.g. status badges. */ children?: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [i, setI] = useState(0);
  const n = images.length;
  const go = useCallback((d: number) => setI((x) => (x + d + n) % n), [n]);

  const open = (k: number) => { setI(k); dialog.current?.showModal(); };
  const close = () => dialog.current?.close();

  useEffect(() => {
    const dlg = dialog.current;
    if (!dlg) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      // In Arabic the next photo is to the left.
      const forward = (e.key === "ArrowRight") === (dir === "ltr");
      go(forward ? 1 : -1);
    };
    dlg.addEventListener("keydown", onKey);
    return () => dlg.removeEventListener("keydown", onKey);
  }, [dir, go]);

  // Lock page scroll while open.
  useEffect(() => {
    const dlg = dialog.current;
    if (!dlg) return;
    const sync = () => { document.documentElement.style.overflow = dlg.open ? "hidden" : ""; };
    dlg.addEventListener("close", sync);
    const obs = new MutationObserver(sync);
    obs.observe(dlg, { attributes: true, attributeFilter: ["open"] });
    return () => { dlg.removeEventListener("close", sync); obs.disconnect(); document.documentElement.style.overflow = ""; };
  }, []);

  const label = (k: number) => `${labels.photo} ${fmt[k]} ${labels.of} ${fmt[n - 1]}`;

  return (
    <>
      <div className="gallery-wrap">
      {children && <div className="gallery-badges">{children}</div>}
      <div className="gallery">
        {[0, 1, 2, 3, 4].map((k) =>
          images[k] ? (
            <button key={k} type="button" className="photo gallery-btn" onClick={() => open(k)} aria-label={`${labels.open}: ${label(k)}`}>
              <img src={images[k]} alt="" loading={k ? "lazy" : "eager"} />
              {k === 4 && n > 5 && <span className="gallery-more">+{fmt[n - 6]} {labels.more}</span>}
            </button>
          ) : <div key={k} className="photo" />,
        )}
      </div>
      {all && n > 1 && (
        <button type="button" className="gallery-all" onClick={() => open(0)}>
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /></svg>
          {all} <span className="num">({fmt[n - 1]})</span>
        </button>
      )}
      </div>

      <dialog ref={dialog} className="lightbox" aria-label={name} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
        <div className="lightbox-top">
          <span className="num" aria-live="polite">{label(i)}</span>
          <button type="button" className="lightbox-btn" onClick={close} aria-label={labels.close}>×</button>
        </div>
        <figure className="lightbox-stage" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
          {n > 0 && <img src={images[i]} alt={`${name} — ${label(i)}`} />}
        </figure>
        {n > 1 && (
          <>
            <button type="button" className="lightbox-btn lightbox-prev" onClick={() => go(-1)} aria-label={labels.prev}>‹</button>
            <button type="button" className="lightbox-btn lightbox-next" onClick={() => go(1)} aria-label={labels.next}>›</button>
          </>
        )}
      </dialog>
    </>
  );
}
