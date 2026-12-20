// deck.gl GeocoderWidget (checked on @deck.gl/widgets 9.4.2): `geocoder: 'custom'` with a `customGeocoder`.
// The widget only flies to a point and cannot mark it, so a weak answer gives no point (null), like no answer.
//
//   new GeocoderWidget({ geocoder: "custom", customGeocoder: deckCustomGeocoder(fromServer({ endpoint })) })

export function deckCustomGeocoder(source) {
  return {
    name: "gridpin",
    requiresApiKey: false,
    placeholderLocation: "27 Boulevard des Moulins, Monaco",
    async geocode(address) {
      const best = (await source.geocode(address, 1))[0];
      return best && !best.weak ? { longitude: best.lon, latitude: best.lat } : null;
    },
  };
}
