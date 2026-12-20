// ol-geocoder (checked on 4.3.3): a provider object; the control itself fetches the URL getParameters names and gives
// the JSON to handleResponse. It fetches by itself, so only a server can answer it (not the engine in the page).
//
//   new Geocoder("nominatim", { provider: olGeocoderProvider("http://localhost:8080"), targetType: "text-input" })
import { label, ordered } from "./carmen.js";

export function olGeocoderProvider(endpoint, { k = 5 } = {}) {
  if (!endpoint) throw new Error("gridpin: olGeocoderProvider needs the endpoint of a GridPin server");
  const url = `${String(endpoint).replace(/\/+$/, "")}/v1/geocode`;
  return {
    getParameters(options) {
      return { url, params: { q: options.query, k: options.limit || k } };
    },
    handleResponse(json) {
      return ordered(json?.results ?? []).map((h) => ({
        lon: h.lon,
        lat: h.lat,
        address: { name: label(h) },
        original: { formatted: label(h), details: { ...h, source: "gridpin" } },
      }));
    },
  };
}
