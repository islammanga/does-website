"use client";
// The Leaflet map for the Projects page. Loaded only in the browser (see MapView),
// so it adds nothing to the Worker's CPU time or bundle.
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type Pin = { id: string; lat: number; lng: number; name: string; href: string; meta: string; price: string; img: string; status: string };

// Free OpenStreetMap tiles (no key). They are darkened with CSS (.projects-map .leaflet-tile-pane)
// to match the brand; CARTO's dark tiles now need an API key.
const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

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
    img.src = p.img;
    img.alt = "";
    img.loading = "lazy";
    a.append(img);
  }
  const body = el("div", "pin-card-body");
  body.append(el("span", "pin-card-status", p.status), el("b", "pin-card-title", p.name));
  if (p.meta) body.append(el("span", "pin-card-meta", p.meta));
  const foot = el("span", "pin-card-foot");
  foot.append(el("span", "num", p.price), el("span", "", cta));
  body.append(foot);
  a.append(body);
  return a;
}

export default function ProjectsMap({ pins, dir, cta, label }: { pins: Pin[]; dir: "ltr" | "rtl"; cta: string; label: string }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!box.current) return;
    const map = L.map(box.current, { scrollWheelZoom: false, zoomControl: true, attributionControl: true });
    map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
    L.tileLayer(TILES, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(map);
    const icon = L.divIcon({ className: "gold-pin", html: "<span></span>", iconSize: [28, 36], iconAnchor: [14, 34], popupAnchor: [0, -30] });
    const markers = pins.map((p) =>
      L.marker([p.lat, p.lng], { icon, title: p.name, alt: p.name, keyboard: true, riseOnHover: true })
        .bindPopup(() => card(p, dir, cta), { className: "pin-popup", maxWidth: 260, minWidth: 240 })
        .addTo(map),
    );
    if (markers.length) {
      const bounds = L.latLngBounds(pins.map((p) => [p.lat, p.lng] as [number, number]));
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 13 });
    } else {
      map.setView([30.0444, 31.2357], 8); // Cairo
    }
    return () => { map.remove(); };
  }, [pins, dir, cta]);

  // dir="ltr" keeps Leaflet's tiles and controls in place on Arabic pages; the cards set their own direction.
  return <div ref={box} className="projects-map" dir="ltr" role="region" aria-label={label} />;
}
