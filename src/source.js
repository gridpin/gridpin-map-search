// Where answers come from: a GridPin server (`gridpin serve`) or the engine in the page (`gridpin-wasm`).
// Both give the same three calls; the adapters do not know which one they use.
//
//   const source = fromServer({ endpoint: "http://localhost:8080" });
//   const source = fromEngine(await GridPin.load(wasmBytes, sheetBytes));
//
// An empty query gives an empty list without a request. A server that does not answer, or answers an error, is an
// error with its text, never an empty list: "the server is down" must not look like "no such address".

const MAX_QUERY = 1000;

function clean(q) {
  return typeof q === "string" ? q.trim() : "";
}

function tooLong(q) {
  if (q.length > MAX_QUERY) throw new Error(`gridpin: the query is longer than ${MAX_QUERY} characters`);
}

export function fromServer({ endpoint, headers = {}, fetch: fetchFn = globalThis.fetch } = {}) {
  if (!endpoint) throw new Error("gridpin: fromServer needs the endpoint of a GridPin server, e.g. http://localhost:8080");
  const base = String(endpoint).replace(/\/+$/, "");
  async function get(path, params, signal) {
    const url = `${base}${path}?${new URLSearchParams(params)}`;
    let res;
    try {
      res = await fetchFn(url, { headers, signal });
    } catch (e) {
      if (e?.name === "AbortError") throw e;
      throw new Error(`gridpin: the server at ${base} did not answer (${e?.message ?? e})`);
    }
    if (!res.ok) {
      let detail = "";
      try { detail = (await res.json()).error ?? ""; } catch { /* not JSON */ }
      throw new Error(`gridpin: the server answered HTTP ${res.status}${detail ? `: ${detail}` : ""}`);
    }
    return res.json();
  }
  return {
    kind: "server",
    async geocode(query, k = 5, { signal } = {}) {
      const q = clean(query);
      if (!q) return [];
      tooLong(q);
      return (await get("/v1/geocode", { q, k }, signal)).results ?? [];
    },
    async suggest(query, k = 5, near = null, { signal } = {}) {
      const q = clean(query);
      if (!q) return [];
      tooLong(q);
      const params = { q, k };
      if (near) params.near = `${near[0]},${near[1]}`;
      return (await get("/v1/suggest", params, signal)).suggestions ?? [];
    },
    async reverse(lat, lon, k = 1, { signal } = {}) {
      return (await get("/v1/reverse", { lat, lon, k }, signal)).results ?? [];
    },
  };
}

export function fromEngine(gp) {
  if (!gp || typeof gp.geocode !== "function") throw new Error("gridpin: fromEngine needs a loaded GridPin (gridpin-wasm)");
  return {
    kind: "engine",
    engine: gp,
    async geocode(query, k = 5) {
      const q = clean(query);
      if (!q) return [];
      tooLong(q);
      return gp.geocode(q, k);
    },
    async suggest(query, k = 5, near = null) {
      const q = clean(query);
      if (!q) return [];
      tooLong(q);
      if (typeof gp.suggest !== "function") throw new Error("gridpin: this gridpin-wasm has no suggest(); update it");
      return gp.suggest(q, k, near);
    },
    async reverse(lat, lon, k = 1) {
      return gp.reverse(lat, lon, k);
    },
  };
}
