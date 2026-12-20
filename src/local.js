// `localGeocoder` of @maplibre/maplibre-gl-geocoder and @mapbox/mapbox-gl-geocoder: a synchronous function that answers
// from the engine loaded in the page (gridpin-wasm). With `localGeocoderOnly: true` the page asks nothing of the network
// after it has loaded the engine and the sheet.
//
//   new MaplibreGeocoder({ forwardGeocode: async () => ({ features: [] }) },
//                        { maplibregl, localGeocoder: localGeocoder(gp), localGeocoderOnly: true })
import { ordered, toCarmen } from "./carmen.js";

export function localGeocoder(gp, { k = 5 } = {}) {
  if (!gp || typeof gp.geocode !== "function") throw new Error("gridpin: localGeocoder needs a loaded GridPin (gridpin-wasm)");
  return (query) => {
    const q = typeof query === "string" ? query.trim() : "";
    if (!q) return [];
    return ordered(gp.geocode(q, k)).map(toCarmen);
  };
}
