// Geometri for Varsom-regioner: tolke polygon fra NVE og velge prøvepunkter.

export type LatLon = { lat: number; lon: number };

/** NVE-format: "lat,lon lat,lon ..." (lat først, par skilt med mellomrom). */
export function parsePolygon(s: string): LatLon[] {
  return s
    .trim()
    .split(/\s+/)
    .map((p) => p.split(","))
    .filter((a) => a.length === 2)
    .map(([a, b]) => ({ lat: Number(a), lon: Number(b) }))
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
}

/** Ray casting. Fungerer for enkle polygoner (ikke selvkryssende). */
export function inside(pt: LatLon, poly: LatLon[]): boolean {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.lat > pt.lat) !== (b.lat > pt.lat) &&
        pt.lon < ((b.lon - a.lon) * (pt.lat - a.lat)) / (b.lat - a.lat) + a.lon) hit = !hit;
  }
  return hit;
}

export function insideAny(pt: LatLon, polys: LatLon[][]): boolean {
  return polys.some((p) => inside(pt, p));
}

/**
 * Velger inntil `max` punkter jevnt fordelt inne i regionen:
 * lager et rutenett over regionens avgrensning, beholder punktene som ligger
 * inne i polygonet, og plukker deretter et spredt utvalg (lengst fra allerede valgte).
 */
export function samplePoints(polys: LatLon[][], max = 4, grid = 7): LatLon[] {
  const all = polys.flat();
  if (!all.length) return [];
  const minLat = Math.min(...all.map((p) => p.lat)), maxLat = Math.max(...all.map((p) => p.lat));
  const minLon = Math.min(...all.map((p) => p.lon)), maxLon = Math.max(...all.map((p) => p.lon));
  const cands: LatLon[] = [];
  for (let i = 0; i < grid; i++) for (let j = 0; j < grid; j++) {
    const pt = {
      lat: minLat + ((i + 0.5) / grid) * (maxLat - minLat),
      lon: minLon + ((j + 0.5) / grid) * (maxLon - minLon),
    };
    if (insideAny(pt, polys)) cands.push(pt);
  }
  if (!cands.length) {
    // Smal region: bruk tyngdepunktet av hjørnene.
    return [{ lat: avg(all.map((p) => p.lat)), lon: avg(all.map((p) => p.lon)) }];
  }
  const c = { lat: avg(cands.map((p) => p.lat)), lon: avg(cands.map((p) => p.lon)) };
  const chosen: LatLon[] = [closest(c, cands)];
  while (chosen.length < Math.min(max, cands.length)) {
    let best = cands[0], bestD = -1;
    for (const p of cands) {
      const d = Math.min(...chosen.map((q) => dist(p, q)));
      if (d > bestD) { bestD = d; best = p; }
    }
    chosen.push(best);
  }
  return chosen.map((p) => ({ lat: round4(p.lat), lon: round4(p.lon) }));
}

const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
const round4 = (x: number) => Math.round(x * 1e4) / 1e4; // MET ber om maks 4 desimaler
function dist(a: LatLon, b: LatLon) {
  const k = Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180);
  return Math.hypot(a.lat - b.lat, (a.lon - b.lon) * k);
}
function closest(c: LatLon, ps: LatLon[]) {
  return ps.reduce((best, p) => (dist(p, c) < dist(best, c) ? p : best), ps[0]);
}
