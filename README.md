# gridpin-map-search

Address search on a Leaflet map without a geocoding service. The answers come from your own
[GridPin](https://gridpin.dev/from/github) server, or from the GridPin engine running inside the page. The same
package fills the "own geocoder" slot of MapLibre, Mapbox GL, OpenLayers and deck.gl.

**[Demo](https://gridpin.github.io/gridpin-map-search/demo/)**: search the addresses of Monaco on a Leaflet map. The
geocoder runs in the page, and what you type stays in your browser.

## Requirements

| Map library | Checked version | Adapter |
|---|---|---|
| Leaflet with [leaflet-control-geocoder](https://github.com/perliedman/leaflet-control-geocoder) 42 | Leaflet 1.9.4 and 2.0.0-beta.6 | `leafletControlGeocoder` |
| Leaflet with [leaflet-geosearch](https://github.com/smeijer/leaflet-geosearch) 5.4 | Leaflet 1.9.4 | `geosearchProvider` |
| @maplibre/maplibre-gl-geocoder | 1.10.0 | `maplibreGeocoderApi`, `localGeocoder` |
| @mapbox/mapbox-gl-geocoder | 5.1.3 | `localGeocoder` |
| ol-geocoder | 4.3.3 | `olGeocoderProvider` (server only) |
| deck.gl `GeocoderWidget` | 9.4.2 | `deckCustomGeocoder` |

- The package has no dependencies. Install the map library and its search control yourself.
- It works in browsers that support ES modules, on phones too.
- GridPin answers for one country per file. The countries: Australia, Belgium, Brazil, Canada, Czechia, France,
  Germany, Italy, Mexico, the Netherlands, New Zealand, Poland, Portugal, Serbia, Spain and the United States.
  What each file covers is on the [list of countries](https://gridpin.dev/from/github/countries).

## Install

```sh
npm install gridpin-map-search leaflet leaflet-control-geocoder
```

Then start a server with the file of your country, here France (the tag is the country:
`au be br ca cz de es fr it mx nl nz pl pt rs us`):

```sh
docker run -p 8080:8080 ghcr.io/gridpin/gridpin:fr
```

A page from any origin may ask the server ([documentation](https://gridpin.dev/from/github/docs#serve)).

## Leaflet: search box with suggestions

```js
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { geocoder } from "leaflet-control-geocoder";
import "leaflet-control-geocoder/dist/Control.Geocoder.css";
import { fromServer, leafletControlGeocoder } from "gridpin-map-search";

const map = L.map("map").setView([48.8566, 2.3522], 13);
const source = fromServer({ endpoint: "http://localhost:8080" });
geocoder({ geocoder: leafletControlGeocoder(source, L), collapsed: false }).addTo(map);
```

With Leaflet 2, use `import * as L from "leaflet"` and `new L.Map("map")`.

With leaflet-geosearch:

```js
import { GeoSearchControl } from "leaflet-geosearch";
import { fromServer, geosearchProvider } from "gridpin-map-search";

map.addControl(new GeoSearchControl({ provider: geosearchProvider(fromServer({ endpoint: "http://localhost:8080" })) }));
```

## Without a server

[gridpin-wasm](https://www.npmjs.com/package/gridpin-wasm) is the same engine for the browser. The page loads the whole
country file, so this suits a small country or a cut of a larger one.

```js
import { GridPin, wasmUrl } from "gridpin-wasm";
import { fromEngine } from "gridpin-map-search";

const read = async (url) => (await fetch(url)).arrayBuffer();
const source = fromEngine(await GridPin.load(await read(wasmUrl), await read("/mc.bin")));
```

Pass this `source` to any adapter except `olGeocoderProvider`.

## Functions

| Function | What it returns |
|---|---|
| `fromServer({ endpoint, headers, fetch })` | a source that asks a GridPin server |
| `fromEngine(gp)` | a source that asks a loaded gridpin-wasm engine |
| `leafletControlGeocoder(source, L, { k })` | the `geocoder` option of leaflet-control-geocoder: search, suggestions, reverse |
| `geosearchProvider(source, { k })` | the `provider` option of leaflet-geosearch |
| `maplibreGeocoderApi(source, { k })` | the first argument of `MaplibreGeocoder` |
| `localGeocoder(gp, { k })` | the `localGeocoder` option of the MapLibre and Mapbox controls; use it with `localGeocoderOnly: true` |
| `olGeocoderProvider(endpoint, { k })` | the `provider` option of ol-geocoder |
| `deckCustomGeocoder(source)` | the `customGeocoder` option of the deck.gl widget |

`k` is how many answers to show, 5 by default. TypeScript types are in the package. Pages for each library are in
[`examples`](https://github.com/gridpin/gridpin-map-search/tree/main/examples).

## How answers are shown

- An answer the engine doubts ends with "(approximate)" and comes after the others. The deck.gl widget can only fly to
  a point, so it gets no doubtful answer.
- A suggestion with a house number that the street does not have ends with "(approximate)" too: its point is the
  street, not the house.
- A server that does not answer is an error, not an empty list.
- An address that is not found gives an empty list.

## License

Apache-2.0. The demo's data file (`demo/mc.bin`) and `demo/addresses.json` are © OpenStreetMap contributors, under the
[ODbL](https://www.openstreetmap.org/copyright).
