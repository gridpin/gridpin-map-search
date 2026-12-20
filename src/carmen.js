// Answers of GridPin as the shapes map libraries expect. A weak answer (the engine itself doubts it) is never shown
// as an ordinary one: it keeps `weak: true` in its properties, its label ends with " (approximate)", and it comes
// after the answers that are not weak. `relevance` is GridPin's confidence: a score of how well the answer matches
// the query, not a probability and not Mapbox's relevance.

export const WEAK_MARK = " (approximate)";

/** Is the answer not the address that was typed? The engine marks its weak answers itself. A suggestion repeats the
 * typed house number in its label even when the street has no such house; then its point is the street's. */
export function doubtful(hit) {
  if (hit.weak) return true;
  return Boolean(hit.label) && hit.precision === "street" && hit.label !== `${hit.street}, ${hit.commune}`;
}

/** The text a person reads: "27 Boulevard des Moulins, 98000 Monaco". A suggestion already has its label. */
export function label(hit) {
  if (hit.label) return doubtful(hit) ? hit.label + WEAK_MARK : hit.label;
  const street = [hit.housenumber, hit.street].filter(Boolean).join(" ");
  const place = [hit.postcode, hit.commune].filter(Boolean).join(" ");
  const text = [street, place].filter(Boolean).join(", ") || hit.region || "";
  return hit.weak ? text + WEAK_MARK : text;
}

/** Answers without doubt first, the order of the engine kept inside each group. */
export function ordered(hits) {
  return [...hits.filter((h) => !doubtful(h)), ...hits.filter(doubtful)];
}

const PLACE_TYPE = { house: "address", interp: "address", near: "address", street: "address", intersection: "address",
  approximate: "address", city: "place", postcode: "postcode", region: "region" };

/** Our own id of an answer: its point and label, so a suggestion can be found again (`searchByPlaceId`). */
export function idOf(hit) {
  return `gridpin.${hit.lat.toFixed(7)},${hit.lon.toFixed(7)}.${encodeURIComponent(label(hit))}`;
}

/** A Carmen GeoJSON feature (what the GL map geocoders expect). */
export function toCarmen(hit) {
  const center = [hit.lon, hit.lat];
  const context = [];
  if (hit.postcode) context.push({ id: `postcode.${hit.postcode}`, text: hit.postcode });
  if (hit.commune) context.push({ id: `place.${hit.commune}`, text: hit.commune });
  if (hit.region) context.push({ id: `region.${hit.region}`, text: hit.region });
  return {
    id: idOf(hit),
    type: "Feature",
    geometry: { type: "Point", coordinates: center },
    center,
    place_name: label(hit),
    text: hit.street || hit.commune || label(hit),
    ...(hit.housenumber ? { address: hit.housenumber } : {}),
    place_type: [PLACE_TYPE[hit.precision] ?? "place"],
    relevance: typeof hit.confidence === "number" ? hit.confidence : undefined,
    context,
    properties: { source: "gridpin", precision: hit.precision, weak: doubtful(hit), confidence: hit.confidence ?? null,
      match_level: hit.match_level ?? null },
  };
}
