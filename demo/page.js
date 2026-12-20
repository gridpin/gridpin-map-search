// The demo: Leaflet 1.9, leaflet-control-geocoder and the GridPin engine in the page with the addresses of Monaco.
import { GridPin, wasmUrl } from "https://cdn.jsdelivr.net/npm/gridpin-wasm@0.13.0/gridpin.js";
import { fromEngine, leafletControlGeocoder } from "../src/index.js";

const state = document.getElementById("state");

async function bytes(url) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url} answered HTTP ${answer.status}`);
  return answer.arrayBuffer();
}

async function start() {
  const [wasm, sheet, points] = await Promise.all([bytes(wasmUrl), bytes("./mc.bin"),
    fetch("./addresses.json").then((r) => r.json())]);
  const source = fromEngine(await GridPin.load(wasm, sheet));
  const { L } = window;
  const map = L.map("map", { preferCanvas: true, zoomSnap: 0.25 });
  map.attributionControl.addAttribution('&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors');
  const dots = points.map((p) => L.circleMarker(p, { radius: 2, stroke: false, fillColor: "#4a6274", fillOpacity: 0.7, interactive: false }));
  map.fitBounds(L.featureGroup(dots).addTo(map).getBounds(), { padding: [12, 12] });

  const geocoder = leafletControlGeocoder(source, L);
  let marker;
  function show(result, query) {
    marker?.remove();
    if (!result) {
      state.textContent = `Not found in Monaco: ${query}`;
      return;
    }
    const text = document.createElement("span");
    text.textContent = result.name; // text, never HTML
    marker = L.marker(result.center, { title: result.name, alt: result.name }).addTo(map).bindPopup(text).openPopup();
    map.setView(result.center, 16);
    state.textContent = `Found: ${result.name}`;
  }
  L.Control.geocoder({ geocoder, collapsed: false, suggestMinLength: 3, suggestTimeout: 100, defaultMarkGeocode: false,
    placeholder: "Address in Monaco" }).on("markgeocode", (e) => show(e.geocode)).addTo(map);
  for (const button of document.querySelectorAll("button[type=button]:not(.leaflet-control-geocoder-icon)")) {
    button.addEventListener("click", async () => show((await geocoder.geocode(button.textContent))[0], button.textContent));
  }
  state.textContent = `Ready: ${points.length.toLocaleString("en")} points, nothing more to download.`;
}

start().catch((error) => { state.textContent = `The demo did not start: ${error.message}`; });
