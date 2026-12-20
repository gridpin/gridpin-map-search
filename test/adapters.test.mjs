// gridpin-map-search: one observer per field each library reads, and the three promises: latitude and longitude in
// their places, a weak answer never shown as an ordinary one, a server error never given as an empty list.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fromServer, fromEngine, toCarmen, label, maplibreGeocoderApi, localGeocoder, leafletControlGeocoder,
  geosearchProvider, olGeocoderProvider, deckCustomGeocoder, WEAK_MARK,
} from "../src/index.js";

const HOUSE = { lat: 43.7436618, lon: 7.428483, street: "Boulevard des Moulins", housenumber: "27", postcode: "98000",
  commune: "Monaco", precision: "house", weak: false, confidence: 0.6, match_level: "PointAddress" };
const TOWN = { lat: 43.7366722, lon: 7.4229752, street: "", commune: "Monaco", postcode: "", precision: "city", weak: true,
  confidence: 0.05 };
const SUGGESTION = { label: "27 Boulevard des Moulins, Monaco", street: "Boulevard des Moulins", commune: "Monaco",
  lat: 43.7436618, lon: 7.428483, precision: "house" };

/** A fetch that answers like a GridPin server and records what it was asked. */
function fakeServer(answers = {}) {
  const asked = [];
  const fetch = async (url) => {
    asked.push(url);
    const u = new URL(url);
    if (answers.status) return new Response(JSON.stringify({ error: "boom" }), { status: answers.status });
    if (u.pathname === "/v1/suggest") return Response.json({ suggestions: answers.suggestions ?? [SUGGESTION] });
    return Response.json({ results: answers.results ?? [TOWN, HOUSE] });
  };
  return { fetch, asked };
}

const L = { // the two Leaflet classes the adapter makes; Leaflet 2 has no factories, so none here
  LatLng: class { constructor(lat, lng) { this.lat = lat; this.lng = lng; } },
  LatLngBounds: class { constructor(a, b) { this.southWest = a; this.northEast = b; } },
};

test("Carmen: [lon, lat] in geometry and center, the label, the house number, the type and the context", () => {
  const f = toCarmen(HOUSE);
  assert.deepEqual(f.geometry.coordinates, [7.428483, 43.7436618]);
  assert.deepEqual(f.center, [7.428483, 43.7436618]);
  assert.equal(f.place_name, "27 Boulevard des Moulins, 98000 Monaco");
  assert.equal(f.text, "Boulevard des Moulins");
  assert.equal(f.address, "27");
  assert.deepEqual(f.place_type, ["address"]);
  assert.equal(f.relevance, 0.6);
  assert.deepEqual(f.context.map((c) => c.text), ["98000", "Monaco"]);
  assert.equal(f.properties.weak, false);
  assert.deepEqual(toCarmen(TOWN).place_type, ["place"]);
});

test("a weak answer is marked and comes after the others in every adapter", async () => {
  assert.ok(label(TOWN).endsWith(WEAK_MARK));
  assert.ok(!label(HOUSE).endsWith(WEAK_MARK));
  const { fetch } = fakeServer();
  const source = fromServer({ endpoint: "http://gp.test/", fetch });
  const fc = await maplibreGeocoderApi(source).forwardGeocode({ query: "boulevard des moulins 27" });
  assert.deepEqual(fc.features.map((f) => f.properties.weak), [false, true]);
  assert.ok(fc.features[1].place_name.endsWith(WEAK_MARK));
  const lc = await leafletControlGeocoder(source, L).geocode("x");
  assert.deepEqual(lc.map((r) => r.properties.weak), [false, true]);
  const gs = await geosearchProvider(source).search({ query: "x" });
  assert.ok(gs[1].label.endsWith(WEAK_MARK) && !gs[0].label.endsWith(WEAK_MARK));
  const ol = olGeocoderProvider("http://gp.test").handleResponse({ results: [TOWN, HOUSE] });
  assert.ok(ol[1].address.name.endsWith(WEAK_MARK));
  // deck.gl can only fly to a point: a weak answer alone gives none
  const onlyTown = fromServer({ endpoint: "http://gp.test", fetch: fakeServer({ results: [TOWN] }).fetch });
  assert.equal(await deckCustomGeocoder(onlyTown).geocode("monaco", ""), null);
});

test("a suggestion with a house number the street does not have is marked and comes after the real house", async () => {
  const street = { street: "Avenue Saint-Charles", commune: "Monaco", lat: 43.7422443, lon: 7.4268994, precision: "street" };
  const noHouse = { ...street, label: "12 Avenue Saint-Charles, Monaco" };
  const numberLast = { ...street, label: "Avenue Saint-Charles 12, Monaco" };
  const onlyStreet = { ...street, label: "Avenue Saint-Charles, Monaco" };
  const source = fromServer({ endpoint: "http://gp.test",
    fetch: fakeServer({ suggestions: [noHouse, numberLast, onlyStreet, SUGGESTION] }).fetch });
  const expected = ["Avenue Saint-Charles, Monaco", SUGGESTION.label,
    "12 Avenue Saint-Charles, Monaco (approximate)", "Avenue Saint-Charles 12, Monaco (approximate)"];
  assert.deepEqual((await leafletControlGeocoder(source, L).suggest("12 avenue")).map((r) => r.name), expected);
  const api = maplibreGeocoderApi(source);
  const { suggestions } = await api.getSuggestions({ query: "12 avenue" });
  assert.deepEqual(suggestions.map((s) => s.text), expected);
  assert.equal((await api.searchByPlaceId({ query: suggestions[2].placeId })).place.properties.weak, true);
  assert.equal((await api.searchByPlaceId({ query: suggestions[0].placeId })).place.properties.weak, false);
});

test("each adapter puts latitude and longitude where its library reads them", async () => {
  const { fetch } = fakeServer({ results: [HOUSE] });
  const source = fromServer({ endpoint: "http://gp.test", fetch });
  const lc = (await leafletControlGeocoder(source, L).geocode("x"))[0];
  assert.deepEqual([lc.center.lat, lc.center.lng], [43.7436618, 7.428483]);
  const gs = (await geosearchProvider(source).search({ query: "x" }))[0];
  assert.deepEqual([gs.x, gs.y], [7.428483, 43.7436618]);
  const ol = olGeocoderProvider("http://gp.test").handleResponse({ results: [HOUSE] })[0];
  assert.deepEqual([ol.lon, ol.lat], [7.428483, 43.7436618]);
  assert.deepEqual(await deckCustomGeocoder(source).geocode("x", ""), { longitude: 7.428483, latitude: 43.7436618 });
});

test("a server error or a server that does not answer is an error with its text, not an empty list", async () => {
  const s500 = fromServer({ endpoint: "http://gp.test", fetch: fakeServer({ status: 500 }).fetch });
  await assert.rejects(s500.geocode("x"), /HTTP 500: boom/);
  await assert.rejects(maplibreGeocoderApi(s500).forwardGeocode({ query: "x" }), /HTTP 500/);
  const down = fromServer({ endpoint: "http://gp.test", fetch: async () => { throw new TypeError("fetch failed"); } });
  await assert.rejects(down.suggest("boulevard"), /did not answer/);
  await assert.rejects(leafletControlGeocoder(down, L).suggest("boulevard"), /did not answer/);
  await assert.rejects(deckCustomGeocoder(down).geocode("x", ""), /did not answer/);
});

test("an empty query asks nothing; a query too long is refused before the request", async () => {
  const { fetch, asked } = fakeServer();
  const source = fromServer({ endpoint: "http://gp.test", fetch });
  assert.deepEqual(await source.geocode(""), []);
  assert.deepEqual(await source.suggest("   "), []);
  assert.equal(asked.length, 0);
  await assert.rejects(source.geocode("a".repeat(2000)), /longer than/);
  assert.equal(asked.length, 0);
});

test("the server source asks the three routes with their parameters", async () => {
  const { fetch, asked } = fakeServer();
  const source = fromServer({ endpoint: "http://gp.test/", fetch, headers: { "X-Key": "k" } });
  await source.geocode("rue a", 3);
  await source.suggest("rue a", 4, [43.7, 7.4]);
  await source.reverse(43.7, 7.4, 1);
  assert.deepEqual(asked.map((u) => new URL(u).pathname), ["/v1/geocode", "/v1/suggest", "/v1/reverse"]);
  assert.equal(new URL(asked[1]).searchParams.get("near"), "43.7,7.4");
  assert.equal(new URL(asked[0]).searchParams.get("k"), "3");
});

test("maplibre: suggestions carry an id that searchByPlaceId turns back into the place; coordinates reverse", async () => {
  const { fetch, asked } = fakeServer({ results: [HOUSE] });
  const api = maplibreGeocoderApi(fromServer({ endpoint: "http://gp.test", fetch }));
  const { suggestions } = await api.getSuggestions({ query: "27 boulevard", proximity: [7.42, 43.73] });
  assert.equal(suggestions[0].text, SUGGESTION.label);
  assert.equal(new URL(asked[0]).searchParams.get("near"), "43.73,7.42");
  const { place } = await api.searchByPlaceId({ query: suggestions[0].placeId });
  assert.deepEqual(place.center, [7.428483, 43.7436618]);
  await api.forwardGeocode({ query: [7.42, 43.74] });
  assert.equal(new URL(asked.at(-1)).pathname, "/v1/reverse");
  assert.equal(new URL(asked.at(-1)).searchParams.get("lat"), "43.74");
});

test("the engine source and localGeocoder answer from the engine, with no request", async () => {
  const gp = { geocode: () => [TOWN, HOUSE], suggest: () => [SUGGESTION], reverse: () => [HOUSE] };
  const source = fromEngine(gp);
  assert.equal((await source.geocode("x"))[0], TOWN);
  assert.equal((await source.suggest("x"))[0], SUGGESTION);
  const features = localGeocoder(gp)("boulevard des moulins 27");
  assert.deepEqual(features.map((f) => f.properties.weak), [false, true]);
  assert.deepEqual(localGeocoder(gp)("  "), []);
  assert.throws(() => fromEngine({}), /loaded GridPin/);
});

test("maplibre: a whole address has no suggestion, so the geocoder's answers are offered instead", async () => {
  const { fetch, asked } = fakeServer({ suggestions: [], results: [HOUSE] });
  const api = maplibreGeocoderApi(fromServer({ endpoint: "http://gp.test", fetch }));
  const { suggestions } = await api.getSuggestions({ query: "27 boulevard des moulins monaco" });
  assert.deepEqual(asked.map((u) => new URL(u).pathname), ["/v1/suggest", "/v1/geocode"]);
  assert.equal(suggestions[0].text, "27 Boulevard des Moulins, 98000 Monaco");
  const { place } = await api.searchByPlaceId({ query: suggestions[0].placeId });
  assert.deepEqual(place.center, [7.428483, 43.7436618]);
});
