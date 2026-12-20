// leaflet-geosearch (checked on 5.4.0): a provider with search({query}) and reverse({lat, lng}).
//
//   new GeoSearch.GeoSearchControl({ provider: geosearchProvider(fromServer({ endpoint })) })
import { label, ordered } from "./carmen.js";

export function geosearchProvider(source, { k = 5 } = {}) {
  const result = (h) => ({ x: h.lon, y: h.lat, label: label(h), bounds: null, raw: { ...h, source: "gridpin" } });
  return {
    options: {},
    async search({ query, signal } = {}) {
      return ordered(await source.geocode(query, k, { signal })).map(result);
    },
    async reverse({ lat, lng, signal } = {}) {
      return ordered(await source.reverse(lat, lng, 1, { signal })).map(result);
    },
  };
}
