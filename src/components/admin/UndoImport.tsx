"use client";
// Recent imports: undo the latest import within 24 hours (asks first; the database does the work).
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { undoImport, type UndoResult } from "@/lib/admin/market-actions";

const n = (x: number, one: string, many: string) => `${x.toLocaleString("en-US")} ${x === 1 ? one : many}`;

export function UndoImport({ id, until }: { id: string; until: string }) {
  const router = useRouter();
  const [ask, setAsk] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [done, setDone] = useState<UndoResult | null>(null);

  if (done) {
    const extra = [
      done.pages_deleted ? n(done.pages_deleted, "new page removed", "new pages removed") : "",
      done.pages_hidden ? n(done.pages_hidden, "new page hidden (it has leads or other details)", "new pages hidden (they have leads or other details)") : "",
      done.developers_deleted ? n(done.developers_deleted, "new developer removed", "new developers removed") : "",
      done.areas_deleted ? n(done.areas_deleted, "new area removed", "new areas removed") : "",
    ].filter(Boolean).join(", ");
    return <p className="mi-undone" role="status">Undone. The prices are back as they were ({n(done.units, "unit", "units")}){extra ? `; ${extra}` : ""}.</p>;
  }
  if (!ask) {
    return (
      <span className="mi-undo">
        <button type="button" className="btn light sm" onClick={() => setAsk(true)}>Undo this import</button>
        <small>Until {until}</small>
      </span>
    );
  }
  return (
    <div className="mi-undo-ask" role="group" aria-label="Undo this import">
      <p>Put every price list back as it was before this import? Website pages go back too, and pages, developers and areas this import made are removed.</p>
      <div className="mi-undo-btns">
        <button type="button" className="btn danger sm" disabled={pending} onClick={() => start(async () => {
          setError("");
          const r = await undoImport(id);
          if (!r.ok || !r.result) { setError(r.error ?? "The undo failed. Nothing was changed."); return; }
          setDone(r.result);
          router.refresh();
        })}>{pending ? "Undoing…" : "Yes, undo it"}</button>
        <button type="button" className="btn light sm" disabled={pending} onClick={() => setAsk(false)}>Keep it</button>
      </div>
      {error && <p className="mi-err" role="alert">{error}</p>}
    </div>
  );
}
