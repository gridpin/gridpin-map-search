/** One answer of GridPin (/v1/geocode, /v1/reverse) or one suggestion (/v1/suggest). */
export interface Hit {
  lat: number;
  lon: number;
  street?: string;
  housenumber?: string;
  postcode?: string;
  commune?: string;
  region?: string;
  precision: string;
  /** the engine doubts the answer: it is shown with " (approximate)" and after the others */
  weak?: boolean;
  /** how well the answer matches the query; not a probability */
  confidence?: number;
  match_level?: string;
  label?: string;
}

export interface Source {
  kind: "server" | "engine";
  geocode(query: string, k?: number, options?: { signal?: AbortSignal }): Promise<Hit[]>;
  suggest(query: string, k?: number, near?: [number, number] | null, options?: { signal?: AbortSignal }): Promise<Hit[]>;
  reverse(lat: number, lon: number, k?: number, options?: { signal?: AbortSignal }): Promise<Hit[]>;
}

/** A loaded gridpin-wasm engine. */
export interface Engine {
  geocode(query: string, k?: number): Hit[];
  suggest(query: string, k?: number, near?: [number, number] | null): Hit[];
  reverse(lat: number, lon: number, k?: number): Hit[];
}

export function fromServer(options: { endpoint: string; headers?: Record<string, string>; fetch?: typeof fetch }): Source;
export function fromEngine(gp: Engine): Source;

export const WEAK_MARK: string;
export function label(hit: Hit): string;
export function ordered(hits: Hit[]): Hit[];
/** A Carmen GeoJSON feature; `relevance` is GridPin's confidence, not Mapbox's relevance. */
export function toCarmen(hit: Hit): GeoJSON.Feature & { center: [number, number]; place_name: string; text: string; place_type: string[] };

export function maplibreGeocoderApi(source: Source, options?: { k?: number }): {
  forwardGeocode(config: any): Promise<any>;
  reverseGeocode(config: any): Promise<any>;
  getSuggestions(config: any): Promise<{ suggestions: { text: string; placeId: string }[] }>;
  searchByPlaceId(config: any): Promise<{ place: any }>;
};
export function localGeocoder(gp: Engine, options?: { k?: number }): (query: string) => any[];
export function leafletControlGeocoder(source: Source, L: any, options?: { k?: number }): {
  geocode(query: string, context?: any): Promise<any[]>;
  suggest(query: string, context?: any): Promise<any[]>;
  reverse(location: { lat: number; lng: number }, scale?: number): Promise<any[]>;
};
export function geosearchProvider(source: Source, options?: { k?: number }): {
  search(options: { query: string; signal?: AbortSignal }): Promise<{ x: number; y: number; label: string; bounds: null; raw: any }[]>;
  reverse(options: { lat: number; lng: number; signal?: AbortSignal }): Promise<any[]>;
};
export function olGeocoderProvider(endpoint: string, options?: { k?: number }): {
  getParameters(options: { query: string; limit?: number }): { url: string; params: Record<string, string | number> };
  handleResponse(json: any): any[];
};
export function deckCustomGeocoder(source: Source): {
  name: string;
  requiresApiKey: boolean;
  placeholderLocation: string;
  geocode(address: string): Promise<{ longitude: number; latitude: number } | null>;
};
