"use client";
// "Add a master plan": picks the image, shrinks it in the browser to at most
// 4096 px on the longest side (the most a phone's map can draw), then sends it.
import { useState } from "react";
import { createPlan } from "@/lib/admin/plans";

const MAX = 4096;
type Opt = { value: string; label: string };

async function prepare(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
  const width = Math.round(bmp.width * k), height = Math.round(bmp.height * k);
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, width, height);
  bmp.close();
  const enc = (type: string, q?: number) => new Promise<Blob | null>((res) => canvas.toBlob(res, type, q));
  // WebP keeps transparency and is small; browsers that can't make WebP give PNG instead.
  let blob = await enc("image/webp", 0.86);
  if (!blob || blob.type !== "image/webp" || blob.size > 9 * 1024 * 1024) blob = await enc("image/jpeg", 0.88);
  if (!blob) throw new Error("This image couldn't be read.");
  return { blob, width, height };
}

export function PlanUpload({ projects, market }: { projects: Opt[]; market: Opt[] }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <form
      className="fields card"
      onSubmit={async (e) => {
        e.preventDefault();
        setErr("");
        const f = new FormData(e.currentTarget);
        const file = f.get("source");
        if (!(file instanceof File) || !file.size) { setErr("Choose the master plan image."); return; }
        if (!/^image\/(png|jpe?g|webp|gif|bmp|avif)$/.test(file.type)) { setErr("Use an image (JPG, PNG or WebP). For a PDF, take a screenshot of the plan page first."); return; }
        setBusy(true);
        try {
          const { blob, width, height } = await prepare(file);
          f.delete("source");
          f.set("file", new File([blob], `plan.${blob.type === "image/webp" ? "webp" : "jpg"}`, { type: blob.type }));
          f.set("width", String(width)); f.set("height", String(height));
          await createPlan(f); // goes to the alignment screen
        } catch (x) {
          if ((x as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw x;
          setErr((x as Error).message || "Upload failed. Try again.");
          setBusy(false);
        }
      }}
    >
      {err && <p className="notice err" role="alert">{err}</p>}
      <label className="f half">Project
        <select name="link" required defaultValue="">
          <option value="" disabled>Choose…</option>
          <optgroup label="Website projects">{projects.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</optgroup>
          {market.length > 0 && <optgroup label="Market map only (partners)">{market.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</optgroup>}
        </select>
      </label>
      <label className="f half">Name<small>Optional, e.g. &ldquo;Phase 2&rdquo;. Empty uses the project name.</small><input name="name" maxLength={120} /></label>
      <label className="f">Master plan image
        <small>The top-down plan from the developer&rsquo;s brochure: the sharper the better (JPG, PNG or WebP). Large images are reduced automatically.</small>
        <input name="source" type="file" accept="image/*" required />
      </label>
      <div className="actions">
        <button className="btn gold" type="submit" disabled={busy}>{busy ? <><span className="spinner" aria-hidden="true" /> Uploading…</> : "Upload and line it up"}</button>
      </div>
    </form>
  );
}
