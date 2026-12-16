"use client";
// Line up a master plan with the satellite photo: drag the plan to move it,
// drag the gold corner to turn and resize it, fine-tune with the controls,
// make it see-through to check the roads match, then Save.
import { useEffect, useRef, useState } from "react";
import maplibregl, { type ImageSource, type Map as MLMap, type Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { mapStyle, type Basemap } from "@/lib/geo/basemap";
import { corners, metresBetween, offset, type LngLat, type Placement } from "@/lib/geo/plan";
import { savePlacement } from "@/lib/admin/plans";

type Props = {
  id: string; url: string; token?: string; isNew: boolean;
  start: Placement & { opacity: number; name: string; published: boolean };
  pin?: { lat: number; lng: number; name: string } | null;
};

const deg = (r: number) => (r * 180) / Math.PI;

export function PlanEditor({ id, url, token, isNew, start, pin }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const handles = useRef<{ move?: Marker; turns?: Marker[] }>({});
  const turning = useRef(-1); // which corner is being dragged
  const [p, setP] = useState<Placement>({ lat: start.lat, lng: start.lng, widthM: start.widthM, heightM: start.heightM, rotation: start.rotation });
  const [opacity, setOpacity] = useState(start.opacity);
  const [peek, setPeek] = useState(false);
  const [name, setName] = useState(start.name);
  const [published, setPublished] = useState(start.published);
  const [base, setBase] = useState<Basemap>("satellite");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(isNew ? { ok: true, text: "Uploaded. Now line it up with the satellite photo, then Save." } : null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const pRef = useRef(p); pRef.current = p;
  const opRef = useRef(start.opacity);
  const ratio = useRef(start.heightM / start.widthM); // keeps the image's shape while resizing

  const update = (next: Placement) => { setP(next); setDirty(true); setMsg(null); };

  // Map, image and the two handles: created once.
  useEffect(() => {
    if (!box.current) return;
    const m = new maplibregl.Map({
      container: box.current, style: mapStyle("satellite", token), center: [start.lng, start.lat], zoom: 15, maxZoom: 20,
      dragRotate: false, pitchWithRotate: false, touchPitch: false, attributionControl: { compact: true },
    });
    m.touchZoomRotate.disableRotation();
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
    map.current = m;
    const addImage = () => {
      if (m.getSource("plan")) return;
      m.addSource("plan", { type: "image", url, coordinates: corners(pRef.current) as [LngLat, LngLat, LngLat, LngLat] });
      m.addLayer({ id: "plan", type: "raster", source: "plan", paint: { "raster-opacity": opRef.current, "raster-fade-duration": 0 } });
    };
    m.on("style.load", addImage);
    const cs = corners(pRef.current);
    m.fitBounds([[Math.min(...cs.map((c) => c[0])), Math.min(...cs.map((c) => c[1]))], [Math.max(...cs.map((c) => c[0])), Math.max(...cs.map((c) => c[1]))]], { padding: { top: 90, bottom: 60, left: 60, right: 60 }, duration: 0 });

    const dot = (cls: string, label: string) => { const b = document.createElement("button"); b.type = "button"; b.className = cls; b.setAttribute("aria-label", label); b.title = label; return b; };
    const move = new maplibregl.Marker({ element: dot("pe-move", "Drag to move the plan"), draggable: true }).setLngLat([start.lng, start.lat]).addTo(m);
    // A gold handle on every corner: drag any of them to turn and resize (one is always within reach).
    const SIGNS: [number, number][] = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; // top-left, top-right, bottom-right, bottom-left
    const turns = SIGNS.map(([sx, sy], i) => {
      const t = new maplibregl.Marker({ element: dot("pe-turn", "Drag to turn and resize the plan"), draggable: true }).setLngLat(cs[i]).addTo(m);
      t.on("dragstart", () => { turning.current = i; });
      t.on("drag", () => {
        const cur = pRef.current, ll = t.getLngLat();
        const [dx, dy] = metresBetween([cur.lng, cur.lat], [ll.lng, ll.lat]);
        const half = Math.hypot(cur.widthM / 2, cur.heightM / 2), d = Math.hypot(dx, dy);
        if (d < 10) return;
        const k = d / half;
        const a0 = Math.atan2(sy * cur.heightM / 2, sx * cur.widthM / 2); // this corner's angle before turning
        let rotation = deg(a0 - Math.atan2(dy, dx));                       // clockwise, like a compass
        rotation = ((((rotation + 180) % 360) + 360) % 360) - 180;
        update({ ...cur, widthM: Math.max(20, cur.widthM * k), heightM: Math.max(20, cur.heightM * k), rotation });
      });
      t.on("dragend", () => { turning.current = -1; const c = corners(pRef.current); turns.forEach((x, j) => x.setLngLat(c[j])); });
      return t;
    });
    move.on("drag", () => { const ll = move.getLngLat(); update({ ...pRef.current, lat: ll.lat, lng: ll.lng }); });
    move.on("dragend", () => {
      // If part of the plan has slid off the screen, bring it back so every handle can be reached.
      const b = m.getBounds(), c = corners(pRef.current);
      if (c.some(([x, y]) => !b.contains([x, y]))) m.easeTo({ center: [pRef.current.lng, pRef.current.lat], duration: 400 });
    });
    handles.current = { move, turns };
    if (pin) {
      const e = document.createElement("span"); e.className = "pe-pin"; e.title = `${pin.name}: the project's map location`;
      new maplibregl.Marker({ element: e }).setLngLat([pin.lng, pin.lat]).addTo(m);
    }
    return () => { m.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the image and handles in step with the placement.
  useEffect(() => {
    const m = map.current; if (!m) return;
    const cs = corners(p);
    (m.getSource("plan") as ImageSource | undefined)?.setCoordinates(cs as [LngLat, LngLat, LngLat, LngLat]);
    const { move, turns } = handles.current;
    move?.setLngLat([p.lng, p.lat]);
    turns?.forEach((t, i) => { if (turning.current !== i) t.setLngLat(cs[i]); });
  }, [p]);
  useEffect(() => { opRef.current = peek ? 0.15 : opacity; const m = map.current; if (m?.getLayer("plan")) m.setPaintProperty("plan", "raster-opacity", opRef.current); }, [opacity, peek]);

  // Leaving with unsaved changes: ask first.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const nudge = (dx: number, dy: number) => { const [lng, lat] = offset([p.lng, p.lat], dx, dy); update({ ...p, lat, lng }); };
  const step = (e: React.MouseEvent) => (e.shiftKey ? 10 : 2);
  const save = async (pub = published) => {
    setSaving(true);
    const r = await savePlacement(id, { ...p, opacity, name, published: pub }).catch(() => ({ ok: false, error: "Couldn't reach the server. Check your connection." }));
    setSaving(false);
    if (r.ok) { setDirty(false); setPublished(pub); setMsg({ ok: true, text: pub ? "Saved. It is on the map." : "Saved. It is hidden from the map until you tick “Show on the map”." }); }
    else setMsg({ ok: false, text: r.error ?? "Couldn't save." });
  };

  return (
    <div className="pe">
      <div className="pe-map-wrap">
        <div className="pe-map" ref={box} />
        <div className="pe-floating">
          <button type="button" className="pmap-tool" onClick={() => { const n = base === "satellite" ? "streets" : "satellite"; setBase(n); map.current?.setStyle(mapStyle(n, token)); }}>
            {base === "satellite" ? "Street map" : "Satellite"}
          </button>
          <button type="button" className={`pmap-tool${peek ? " on" : ""}`} onPointerDown={() => setPeek(true)} onPointerUp={() => setPeek(false)} onPointerLeave={() => setPeek(false)}
            onKeyDown={(e) => e.key === " " && setPeek(true)} onKeyUp={() => setPeek(false)}>Hold to see under</button>
        </div>
      </div>

      <div className="pe-side card">
        {msg && <p className={`notice${msg.ok ? "" : " err"}`} role={msg.ok ? "status" : "alert"}>{msg.text}</p>}
        <ol className="pe-steps help">
          <li>Drag the <b>white circle</b> (centre) to move the plan over the compound.</li>
          <li>Drag any <b>gold corner</b> to turn and resize it until the roads line up.</li>
          <li>Lower the opacity, or hold <b>Hold to see under</b>, to compare with the photo.</li>
        </ol>
        <label className="f">Name<input value={name} maxLength={120} onChange={(e) => { setName(e.target.value); setDirty(true); }} /></label>
        <label className="f">Turn: {p.rotation.toFixed(1)}°
          <input type="range" min={-180} max={180} step={0.1} value={p.rotation} onChange={(e) => update({ ...p, rotation: Number(e.target.value) })} />
        </label>
        <div className="pe-row">
          <label className="f">Width (m)<input type="number" min={20} max={50000} step={1} value={Math.round(p.widthM)}
            onChange={(e) => { const w = Number(e.target.value); if (w >= 20) update({ ...p, widthM: w, heightM: Math.max(20, w * (p.heightM / p.widthM)) }); }} /></label>
          <label className="f">Height (m)<input type="number" min={20} max={50000} step={1} value={Math.round(p.heightM)}
            onChange={(e) => { const h = Number(e.target.value); if (h >= 20) update({ ...p, heightM: h }); }} /></label>
        </div>
        <p className="help" style={{ marginTop: -6 }}>Width keeps the shape; height stretches it (only if the brochure image is squashed).
          {Math.abs(p.heightM / p.widthM - ratio.current) > 0.005 && <> <button type="button" className="linkish" onClick={() => update({ ...p, heightM: p.widthM * ratio.current })}>Reset shape</button></>}</p>
        <label className="f">Opacity: {Math.round(opacity * 100)}%
          <input type="range" min={0.2} max={1} step={0.05} value={opacity} onChange={(e) => { setOpacity(Number(e.target.value)); setDirty(true); }} />
        </label>
        <div className="pe-nudge" role="group" aria-label="Move a little (hold Shift for 10 m)">
          <span className="help">Move a little:</span>
          <button type="button" className="btn light" aria-label="Move north" onClick={(e) => nudge(0, step(e))}>↑</button>
          <button type="button" className="btn light" aria-label="Move south" onClick={(e) => nudge(0, -step(e))}>↓</button>
          <button type="button" className="btn light" aria-label="Move west" onClick={(e) => nudge(-step(e), 0)}>←</button>
          <button type="button" className="btn light" aria-label="Move east" onClick={(e) => nudge(step(e), 0)}>→</button>
        </div>
        <label className="check"><input type="checkbox" checked={published} onChange={(e) => { setPublished(e.target.checked); setDirty(true); }} /> Show on the map</label>
        <div className="actions">
          <button type="button" className="btn gold" disabled={saving} onClick={() => save()}>{saving ? "Saving…" : dirty ? "Save" : "Saved"}</button>
          <button type="button" className="btn light" onClick={() => { const m = map.current; if (m) { const cs = corners(p); m.fitBounds([[Math.min(...cs.map((c) => c[0])), Math.min(...cs.map((c) => c[1]))], [Math.max(...cs.map((c) => c[0])), Math.max(...cs.map((c) => c[1]))]], { padding: { top: 90, bottom: 60, left: 60, right: 60 } }); } }}>Zoom to plan</button>
        </div>
        <p className="help">Turn {p.rotation.toFixed(1)}° · {Math.round(p.widthM)} × {Math.round(p.heightM)} m · centre {p.lat.toFixed(5)}, {p.lng.toFixed(5)}</p>
      </div>
    </div>
  );
}

