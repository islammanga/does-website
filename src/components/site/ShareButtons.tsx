"use client";
import { useEffect, useState } from "react";
import { WhatsAppIcon } from "./Icons";

export function ShareButtons({ path, title, labels }: { path: string; title: string; labels: { share: string; copy: string; copied: string; whatsapp: string } }) {
  const [url, setUrl] = useState(path);
  const [copied, setCopied] = useState(false);
  useEffect(() => { setUrl(new URL(path, window.location.origin).toString()); }, [path]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Older browsers: fall back to a hidden text box.
      const ta = document.createElement("textarea");
      ta.value = url;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.append(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="share" role="group" aria-label={labels.share}>
      <span className="label">{labels.share}</span>
      <button type="button" className="share-btn" onClick={copy}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>
        <span aria-live="polite">{copied ? labels.copied : labels.copy}</span>
      </button>
      <a className="share-btn" href={`https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`} target="_blank" rel="noopener noreferrer">
        <WhatsAppIcon size={16} />{labels.whatsapp}
      </a>
    </div>
  );
}
