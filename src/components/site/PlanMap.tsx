"use client";
// The projects map (public site and partner dashboard): a satellite photo with
// each project's name, its master plan laid over its real position when you
// zoom in, a list of the projects in view, and "draw an area" to search.
// Loaded only in the browser (see MapView), so it costs the Worker nothing.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import maplibregl, { type Map as MLMap, type Marker, type Popup } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { mapStyle, type Basemap } from "@/lib/geo/basemap";
import { bbox, inside, type LngLat, type MapPlan } from "@/lib/geo/plan";

export type Pin = { id: string; lat: number; lng: number; name: string; href: string; meta: string; price: string; img: string; status: string };

export type MapText = {
  inView: string;      // "Projects on the map"
  count: string;       // "{n} projects"
  countOne: string;    // "1 project"
  satellite: string; streets: string;
  draw: string; finish: string; clear: string; drawHelp: string;
  none: string;        // "No projects in this part of the map."
};

const arDigits = (s: string) => s.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
const PLAN_MIN_ZOOM = 11;    // master plans appear from this zoom
const LABEL_MIN_ZOOM = 9;    // below this, names shrink to dots

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text?: string) {
  const e = document.createElement(tag);
  e.className = cls;
  if (text) e.textContent = text; // textContent, never innerHTML: names come from the database
  return e;
}

function card(p: Pin, dir: string, cta: string) {
  const a = el("a", "pin-card");
  a.href = p.href;
  a.dir = dir;
  if (p.img) {
    const img = el("img", "");
    img.src = p.img; img.alt = ""; img.loading = "lazy";
    a.append(img);
  }
  const body = el("div", "pin-card-body");
  if (p.status) body.append(el("span", "pin-card-status", p.status));
  body.append(el("b", "pin-card-title", p.name));
  if (p.meta) body.append(el("span", "pin-card-meta", p.meta));
  const foot = el("span", "pin-card-foot");
  foot.append(el("span", "num", p.price), el("span", "", cta));
  body.append(foot);
  a.append(body);
  return a;
}

export default function PlanMap({ pins, plans, dir, cta, label, text, token, variant = "site" }: {
  pins: Pin[]; plans: MapPlan[]; dir: "ltr" | "rtl"; cta: string; label: string; text: MapText; token?: string; variant?: "site" | "portal";
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const markers = useRef(new Map<string, Marker>());
  const popup = useRef<Popup | null>(null);
  const added = useRef(new Set<string>());
  const ready = useRef(false); // the style is loaded (MapLibre's isStyleLoaded also waits for every tile)
  const [base, setBase] = useState<Basemap>("satellite");
  const [inView, setInView] = useState<string[]>(pins.map((p) => p.id));
  const [drawing, setDrawing] = useState(false);
  const [area, setArea] = useState<LngLat[]>([]);
  const [closed, setClosed] = useState(false);
  const areaRef = useRef({ area, closed, drawing });
  areaRef.current = { area, closed, drawing };
  const byId = useMemo(() => new Map(pins.map((p) => [p.id, p])), [pins]);

  /** Which pins are in view (and inside the drawn area, if any). */
  const refresh = useCallback(() => {
    const m = map.current;
    if (!m) return;
    const b = m.getBounds();
    const { area: poly, closed: done } = areaRef.current;
    const ids: string[] = [];
    for (const p of pins) {
      const inArea = !done || inside([p.lng, p.lat], poly);
      markers.current.get(p.id)?.getElement().classList.toggle("is-out", !inArea);
      if (inArea && b.contains([p.lng, p.lat])) ids.push(p.id);
    }
    setInView(ids);
    box.current?.classList.toggle("is-far", m.getZoom() < LABEL_MIN_ZOOM);
  }, [pins]);

  /** Add the master plans that are near the view (once each; again after a style change). */
  const addPlans = useCallback(() => {
    const m = map.current;
    if (!m || !ready.current || m.getZoom() < PLAN_MIN_ZOOM - 1) return;
    const [w, s, e, n] = m.getBounds().toArray().flat();
    for (const p of plans) {
      const id = `plan-${p.id}`;
      if (added.current.has(id)) continue;
      const [pw, ps, pe, pn] = bbox(p.corners);
      if (pe < w - 0.05 || pw > e + 0.05 || pn < s - 0.05 || ps > n + 0.05) continue;
      m.addSource(id, { type: "image", url: p.url, coordinates: p.corners as [LngLat, LngLat, LngLat, LngLat] });
      m.addLayer({ id, type: "raster", source: id, minzoom: PLAN_MIN_ZOOM, paint: { "raster-opacity": p.opacity, "raster-fade-duration": 250 } }, m.getLayer("area-fill") ? "area-fill" : undefined);
      added.current.add(id);
    }
  }, [plans]);

  /** The drawn area as map layers. */
  const drawArea = useCallback(() => {
    const m = map.current;
    if (!m || !ready.current) return;
    const { area: pts, closed: done } = areaRef.current;
    const ring = done && pts.length > 2 ? [...pts, pts[0]] : pts;
    const data: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: [
        ...(done && pts.length > 2 ? [{ type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [ring] } }] : []),
        ...(ring.length > 1 ? [{ type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: ring } }] : []),
        ...pts.map((c) => ({ type: "Feature" as const, properties: {}, geometry: { type: "Point" as const, coordinates: c } })),
      ],
    };
    const src = m.getSource("area") as maplibregl.GeoJSONSource | undefined;
    if (src) { src.setData(data); return; }
    m.addSource("area", { type: "geojson", data });
    m.addLayer({ id: "area-fill", type: "fill", source: "area", filter: ["==", "$type", "Polygon"], paint: { "fill-color": "#d4af5f", "fill-opacity": 0.12 } });
    m.addLayer({ id: "area-line", type: "line", source: "area", filter: ["==", "$type", "LineString"], paint: { "line-color": "#d4af5f", "line-width": 2.5, "line-dasharray": [2, 1] } });
    m.addLayer({ id: "area-dots", type: "circle", source: "area", filter: ["==", "$type", "Point"], paint: { "circle-radius": 5, "circle-color": "#fff", "circle-stroke-color": "#d4af5f", "circle-stroke-width": 2 } });
  }, []);

  const openPin = useCallback((p: Pin) => {
    const m = map.current;
    if (!m) return;
    popup.current?.remove();
    popup.current = new maplibregl.Popup({ offset: 22, maxWidth: "260px", className: "pmap-popup", focusAfterOpen: true })
      .setLngLat([p.lng, p.lat]).setDOMContent(card(p, dir, cta)).addTo(m);
  }, [dir, cta]);

  // Create the map once per set of pins.
  useEffect(() => {
    if (!box.current) return;
    const m = new maplibregl.Map({
      container: box.current.querySelector(".pmap-canvas") as HTMLElement,
      style: mapStyle("satellite", token),
      center: [31.4, 30.05], zoom: 9, maxZoom: 19,
      cooperativeGestures: variant === "site",
      attributionControl: { compact: true },
      dragRotate: false, pitchWithRotate: false, touchPitch: false,
    });
    m.touchZoomRotate.disableRotation();
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
    map.current = m;
    added.current = new Set();

    for (const p of pins) {
      const pill = el("button", "pmap-pill");
      pill.append(el("span", "", p.name));
      pill.type = "button";
      pill.setAttribute("aria-label", p.name);
      pill.addEventListener("click", (e) => { e.stopPropagation(); if (!areaRef.current.drawing) openPin(p); });
      markers.current.set(p.id, new maplibregl.Marker({ element: pill, anchor: "bottom" }).setLngLat([p.lng, p.lat]).addTo(m));
    }
    if (pins.length) {
      const b = new maplibregl.LngLatBounds();
      pins.forEach((p) => b.extend([p.lng, p.lat]));
      m.fitBounds(b, { padding: 70, maxZoom: 14, duration: 0 });
    }
    ready.current = false;
    m.on("style.load", () => { ready.current = true; added.current = new Set(); addPlans(); drawArea(); });
    m.on("moveend", () => { refresh(); addPlans(); });
    m.on("load", () => { refresh(); addPlans(); });
    m.on("click", (e) => {
      if (!areaRef.current.drawing) return;
      const pt: LngLat = [e.lngLat.lng, e.lngLat.lat];
      const pts = areaRef.current.area;
      // clicking near the first point closes the shape
      if (pts.length > 2) {
        const first = m.project(pts[0]);
        if (Math.hypot(first.x - e.point.x, first.y - e.point.y) < 14) { setClosed(true); setDrawing(false); return; }
      }
      setArea([...pts, pt]);
    });
    const ms = markers.current;
    return () => { ms.forEach((mk) => mk.remove()); ms.clear(); m.remove(); map.current = null; };
  }, [pins, token, variant, openPin, addPlans, drawArea, refresh]);

  // Redraw the area and re-filter whenever it changes.
  useEffect(() => { drawArea(); refresh(); }, [area, closed, drawArea, refresh]);
  useEffect(() => { box.current?.classList.toggle("is-drawing", drawing); map.current?.getCanvas().style.setProperty("cursor", drawing ? "crosshair" : ""); }, [drawing]);

  const switchBase = () => {
    const next = base === "satellite" ? "streets" : "satellite";
    setBase(next);
    ready.current = false;
    map.current?.setStyle(mapStyle(next, token));
  };
  const startDraw = () => { popup.current?.remove(); setArea([]); setClosed(false); setDrawing(true); };
  const finishDraw = () => { if (area.length > 2) { setClosed(true); setDrawing(false); } };
  const clearArea = () => { setArea([]); setClosed(false); setDrawing(false); };

  const list = inView.map((id) => byId.get(id)).filter(Boolean) as Pin[];
  const n = list.length;
  return (
    <div className={`pmap pmap-${variant}`} dir={dir} role="region" aria-label={label}>
      <div className="pmap-stage" ref={box} dir="ltr">
        <div className="pmap-canvas" />
        <div className="pmap-badges" dir={dir}>
          <span className="pmap-count" role="status">{(n === 1 ? text.countOne : text.count).replace("{n}", dir === "rtl" ? arDigits(String(n)) : String(n))}</span>
        </div>
        <div className="pmap-tools" dir={dir}>
          <button type="button" className="pmap-tool" onClick={switchBase} aria-pressed={base === "streets"}>
            {base === "satellite" ? text.streets : text.satellite}
          </button>
          {!drawing && !closed && <button type="button" className="pmap-tool" onClick={startDraw}>{text.draw}</button>}
          {drawing && <button type="button" className="pmap-tool on" onClick={finishDraw} disabled={area.length < 3}>{text.finish}</button>}
          {(drawing || closed) && <button type="button" className="pmap-tool" onClick={clearArea}>{text.clear}</button>}
        </div>
        {drawing && <p className="pmap-help" dir={dir} role="status">{text.drawHelp}</p>}
      </div>
      <aside className="pmap-list" aria-label={text.inView}>
        <h2 className="pmap-list-title">{text.inView} <span>({dir === "rtl" ? arDigits(String(n)) : n})</span></h2>
        {n ? (
          <ul>
            {list.map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => {
                  const m = map.current; if (!m) return;
                  m.flyTo({ center: [p.lng, p.lat], zoom: Math.max(m.getZoom(), 15), duration: 900 });
                  m.once("moveend", () => openPin(p));
                }}>
                  {p.img ? <img src={p.img} alt="" loading="lazy" /> : <span className="pmap-thumb" aria-hidden="true" />}
                  <span className="pmap-item">
                    <b>{p.name}</b>
                    {p.price && <span className="num">{p.price}</span>}
                    {p.meta && <small>{p.meta}</small>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="pmap-none">{text.none}</p>}
      </aside>
    </div>
  );
}
