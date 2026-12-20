// leaflet-control-geocoder (checked on 42.0.0): an IGeocoder with geocode, suggest and reverse. Suggestions come from
// GridPin's /v1/suggest, so the control suggests while typing, which its Nominatim provider does not allow.
//
//   L.Control.geocoder({ geocoder: leafletControlGeocoder(fromServer({ endpoint }), L) }).addTo(map)
import { label, ordered } from "./carmen.js";

export function leafletControlGeocoder(source, L, { k = 5 } = {}) {
  // the classes exist in Leaflet 1.9 and in 2.0; the factories L.latLng() and L.latLngBounds() only in 1.x
  if (typeof L?.LatLng !== "function" || typeof L.LatLngBounds !== "function") {
    throw new Error("gridpin: pass the page's Leaflet (the global L, or `import * as L from \"leaflet\"`)");
  }
  const result = (h) => {
    const center = new L.LatLng(h.lat, h.lon);
    return { name: label(h), center, bbox: new L.LatLngBounds(center, center), properties: { ...h, source: "gridpin" } };
  };
  return {
    async geocode(query, context) {
      return ordered(await source.geocode(query, k, { signal: context?.signal })).map(result);
    },
    async suggest(query, context) {
      const c = context?.map?.getCenter?.();
      const near = c ? [c.lat, c.lng] : null;
      return ordered(await source.suggest(query, k, near, { signal: context?.signal })).map(result);
    },
    async reverse(location) {
      return ordered(await source.reverse(location.lat, location.lng, 1)).map(result);
    },
  };
}
