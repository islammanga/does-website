"use client";
// Button on the import page: finds coordinates for projects that only have a short map link.
import { useState } from "react";
import { useRouter } from "next/navigation";

export function MapLookup({ waiting, failed }: { waiting: number; failed: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  async function run() {
    setBusy(true); setErr(""); setMsg("Starting…");
    let found = 0, checked = 0;
    try {
      for (let i = 0; i < 60; i++) {
        const res = await fetch("/admin/market-import/locate", { method: "POST" });
        if (res.redirected) throw new Error("Your session has ended. Sign in again, then press the button again.");
        const j = (res.headers.get("content-type") ?? "").includes("json") ? await res.json() : null;
        if (!res.ok || !j) throw new Error(j?.message ?? `The server answered with error ${res.status}.`);
        found += j.found; checked += j.checked;
        setMsg(`Checked ${checked} · found ${found} · ${j.remaining} to go`);
        if (!j.remaining || !j.checked) break;
      }
      setMsg(`Done: found ${found} of ${checked} locations.${found < checked ? " The rest need coordinates typed in by hand." : ""}`);
      router.refresh();
    } catch (e) {
      setErr(`${e instanceof Error ? e.message : "It stopped."} Locations found so far (${found}) are saved; press the button again to carry on.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p>
        {waiting > 0 ? <><b>{waiting}</b> project{waiting === 1 ? " has" : "s have"} only a short Google Maps link, so {waiting === 1 ? "it isn't" : "they aren't"} on the partner map yet.</> : "Every project with a map link has been checked."}
        {failed > 0 && <> {failed} link{failed === 1 ? "" : "s"} couldn&rsquo;t be read.</>}
      </p>
      {waiting > 0 && (
        <button className="btn" type="button" onClick={run} disabled={busy}>
          {busy ? <><span className="spinner" aria-hidden="true" /> Finding locations…</> : "Find map locations"}
        </button>
      )}
      {msg && <p className="help" role="status">{msg}</p>}
      {err && <p className="notice err" role="alert">{err}</p>}
    </div>
  );
}
