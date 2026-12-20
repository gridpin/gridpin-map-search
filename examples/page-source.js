// The source of answers of the example pages: `?endpoint=http://host:port` asks a GridPin server (the default is
// http://localhost:8080); `?sheet=path/to/sheet.bin` loads the engine into the page instead (gridpin-wasm) and asks
// nothing of the network after that.
import { fromEngine, fromServer } from "../src/index.js";

export async function pageSource() {
  const params = new URLSearchParams(location.search);
  const sheet = params.get("sheet");
  if (!sheet) return fromServer({ endpoint: params.get("endpoint") ?? "http://localhost:8080" });
  const { GridPin } = await import("../node_modules/gridpin-wasm/gridpin.js");
  const [wasm, bytes] = await Promise.all([fetch("../node_modules/gridpin-wasm/gridpin_wasm.wasm").then((r) => r.arrayBuffer()),
    fetch(sheet).then((r) => { if (!r.ok) throw new Error(`no sheet at ${sheet}`); return r.arrayBuffer(); })]);
  return fromEngine(await GridPin.load(wasm, bytes));
}
