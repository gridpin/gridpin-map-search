// @maplibre/maplibre-gl-geocoder (checked on 1.10.0): the `geocoderApi` its constructor takes.
//
//   new MaplibreGeocoder(maplibreGeocoderApi(fromServer({ endpoint })), { maplibregl, showResultsWhileTyping: true })
import { idOf, label, ordered, toCarmen } from "./carmen.js";

const collection = (hits) => ({ type: "FeatureCollection", features: ordered(hits).map(toCarmen) });

export function maplibreGeocoderApi(source, { k = 5 } = {}) {
  const seen = new Map(); // suggestion id -> the suggestion, for searchByPlaceId
  return {
    async forwardGeocode(config) {
      const q = config.query;
      if (Array.isArray(q)) return collection(await source.reverse(q[1], q[0], 1));
      return collection(await source.geocode(q, config.limit ?? k));
    },
    async reverseGeocode(config) {
      const [lon, lat] = config.query;
      return collection(await source.reverse(lat, lon, config.limit ?? 1));
    },
    // The control sends typed text, Enter included, only here once getSuggestions exists (1.9.4,
    // _createGeocodeRequest). Suggestions match the start of a street, so a whole address ("10 rue de rivoli paris")
    // has none: then the answers of the geocoder are offered instead.
    async getSuggestions(config) {
      const near = Array.isArray(config.proximity) ? [config.proximity[1], config.proximity[0]] : null;
      let found = ordered(await source.suggest(config.query, config.limit ?? k, near));
      if (!found.length) found = ordered(await source.geocode(config.query, config.limit ?? k));
      return {
        suggestions: found.map((s) => {
          const id = idOf(s);
          seen.set(id, s);
          return { text: label(s), placeId: id };
        }),
      };
    },
    async searchByPlaceId(config) {
      const s = seen.get(config.query);
      return { place: s ? toCarmen(s) : undefined };
    },
  };
}
