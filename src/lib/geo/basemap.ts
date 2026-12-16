// Background maps for MapLibre: a satellite photo (with roads and place names)
// and a plain street map. With a Mapbox public token (MAPBOX_TOKEN, a Cloudflare
// variable) the satellite comes from Mapbox; without one, from Esri's free
// World Imagery, which is fine while building and testing.
import type { StyleSpecification } from "maplibre-gl";

export type Basemap = "satellite" | "streets";

export function mapStyle(kind: Basemap, mapboxToken?: string): StyleSpecification {
  if (kind === "streets") {
    return {
      version: 8,
      sources: {
        osm: {
          type: "raster", tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"], tileSize: 256, maxzoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        },
      },
      layers: [{ id: "base", type: "raster", source: "osm" }],
    };
  }
  if (mapboxToken) {
    return {
      version: 8,
      sources: {
        sat: {
          type: "raster", tileSize: 512, maxzoom: 20,
          tiles: [`https://api.mapbox.com/styles/v1/mapbox/satellite-streets-v12/tiles/512/{z}/{x}/{y}@2x?access_token=${encodeURIComponent(mapboxToken)}`],
          attribution: '&copy; <a href="https://www.mapbox.com/about/maps/">Mapbox</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; Maxar',
        },
      },
      layers: [{ id: "base", type: "raster", source: "sat" }],
    };
  }
  const esri = (s: string) => `https://server.arcgisonline.com/ArcGIS/rest/services/${s}/MapServer/tile/{z}/{y}/{x}`;
  return {
    version: 8,
    sources: {
      sat: { type: "raster", tiles: [esri("World_Imagery")], tileSize: 256, maxzoom: 19, attribution: "Imagery &copy; Esri, Maxar, Earthstar Geographics" },
      roads: { type: "raster", tiles: [esri("Reference/World_Transportation")], tileSize: 256, maxzoom: 19 },
      places: { type: "raster", tiles: [esri("Reference/World_Boundaries_and_Places")], tileSize: 256, maxzoom: 19 },
    },
    layers: [
      { id: "base", type: "raster", source: "sat" },
      { id: "roads", type: "raster", source: "roads", paint: { "raster-opacity": 0.8 } },
      { id: "places", type: "raster", source: "places" },
    ],
  };
}

