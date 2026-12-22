"use client";
// Offers sent: the status of one offer, changed in place.
import { useState, useTransition } from "react";
import { setOfferStatus } from "@/lib/actions/offers";
import { STATUSES } from "@/lib/offers";

export function OfferStatus({ id, status, client }: { id: string; status: string; client: string }) {
  const [v, setV] = useState(status);
  const [pending, start] = useTransition();
  return (
    <label className={`of-st st-${v}`}>
      <span className="sr-only">Status of the offer to {client}</span>
      <select value={v} disabled={pending} onChange={(e) => {
        const next = e.currentTarget.value, prev = v;
        setV(next);
        start(async () => { const r = await setOfferStatus(id, next).catch(() => ({ ok: false })); if (!r.ok) { setV(prev); alert("That didn't save. Try again."); } });
      }}>
        {STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
    </label>
  );
}
