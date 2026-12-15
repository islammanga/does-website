"use client";
// Photo picker that shrinks photos in the browser before they are uploaded:
// longest side 2000 px, WebP at about 80% quality. This protects the 1 GB storage limit
// and makes uploads fast. If a photo can't be read (e.g. some HEIC files), it is sent as is.
import { useRef, useState } from "react";

const MAX = 2000;
const QUALITY = 0.8;

async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" } as ImageBitmapOptions);
    const scale = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, "image/webp", QUALITY));
    // Some old browsers can't write WebP and fall back to PNG; keep whichever is smaller.
    if (!blob || blob.size >= file.size) return file;
    const ext = blob.type === "image/webp" ? "webp" : blob.type.split("/")[1] || "img";
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + "." + ext, { type: blob.type, lastModified: Date.now() });
  } catch {
    return file;
  }
}

const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);

export function ImageInput({ name, multiple = false }: { name: string; multiple?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  const onChange = async () => {
    const el = input.current!;
    const picked = [...(el.files ?? [])];
    if (!picked.length) { setStatus(""); return; }
    setBusy(true);
    const form = el.closest("form");
    form?.setAttribute("data-busy", "1");
    const out: File[] = [];
    let before = 0, after = 0;
    for (let i = 0; i < picked.length; i++) {
      setStatus(`Preparing photo ${i + 1} of ${picked.length}…`);
      const f = await shrink(picked[i]);
      before += picked[i].size; after += f.size;
      out.push(f);
    }
    const dt = new DataTransfer();
    out.forEach((f) => dt.items.add(f));
    el.files = dt.files;
    form?.removeAttribute("data-busy");
    setBusy(false);
    setStatus(`${out.length} photo${out.length > 1 ? "s" : ""} ready: ${kb(before)} → ${kb(after)}. Click Save to upload.`);
  };

  return (
    <>
      <input ref={input} type="file" name={name} accept="image/*" multiple={multiple} onChange={onChange} />
      {status && <span className={`help${busy ? " busy" : ""}`} role="status">{status}</span>}
    </>
  );
}
