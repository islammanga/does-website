"use client";
// ☆ / ★ — add a market project to the partner's shortlist. Updates at once, saves in the background.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setFavorite } from "@/lib/actions/account";

export function StarButton({ id, name, on: initial, withText = false }: { id: string; name: string; on: boolean; withText?: boolean }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  const router = useRouter();
  const label = on ? `Remove ${name} from my shortlist` : `Add ${name} to my shortlist`;
  return (
    <button
      type="button"
      className={`star${on ? " on" : ""}${withText ? " btn light" : ""}`}
      aria-pressed={on}
      aria-label={withText ? undefined : label}
      title={label}
      disabled={pending}
      onClick={() => {
        const next = !on;
        setOn(next);
        start(async () => {
          const r = await setFavorite(id, next).catch(() => ({ ok: false }));
          if (!r.ok) { setOn(!next); alert("That didn't save. Check your connection and try again."); return; }
          router.refresh(); // updates the shortlist count in the menu
        });
      }}
    >
      <span aria-hidden="true">{on ? "★" : "☆"}</span>
      {withText && <span>{on ? " In my shortlist" : " Add to shortlist"}</span>}
    </button>
  );
}
