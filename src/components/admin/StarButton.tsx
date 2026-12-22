"use client";
// ★ — save a market project for the signed-in partner ("Saved"). Updates at once, saves in the background.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setFavorite } from "@/lib/actions/account";
import { Ic } from "./PortalIcons";

export function StarButton({ id, name, on: initial }: { id: string; name: string; on: boolean; withText?: boolean }) {
  const [on, setOn] = useState(initial);
  const [pending, start] = useTransition();
  const router = useRouter();
  const label = on ? `Remove ${name} from Saved` : `Save ${name}`;
  return (
    <button
      type="button"
      className={`star${on ? " on" : ""}`}
      aria-pressed={on}
      aria-label={label}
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
      <Ic.star />
    </button>
  );
}
