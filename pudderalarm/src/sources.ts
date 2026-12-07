// Datakilder: NVE (Varsom-regioner), Fnugg (alpinanlegg) og MET (prognoser).
import { parsePolygon, samplePoints } from "./geo";

export const NVE_REGIONS = "https://api01.nve.no/hydrology/forecast/avalanche/v6.3.2/api/Region";
export const FNUGG_SEARCH =
  "https://api.fnugg.no/search?size=300&sourceFields=" +
  ["name", "site_path", "location", "region",
   "conditions.combined.top.snow", "conditions.combined.top.powder_alarm",
   "conditions.combined.top.last_updated"].join(",");
export const MET_URL = "https://api.met.no/weatherapi/locationforecast/2.0/compact";

export type Area = { id: string; kind: "region" | "resort"; name: string; url: string };
export type Point = { id: string; areaId: string; lat: number; lon: number };
export type Observed = { areaId: string; snowToday: number | null; powderAlarm: boolean; reportedAt: string | null };

/** Varsom A-regioner (de som får daglig skredvarsel), med prøvepunkter. */
export function parseRegions(json: any[], perRegion = 4): { areas: Area[]; points: Point[] } {
  const areas: Area[] = [], points: Point[] = [];
  for (const r of json ?? []) {
    if (r?.TypeName !== "A" || !Array.isArray(r.Polygon)) continue;
    const polys = r.Polygon.map(parsePolygon).filter((p: unknown[]) => p.length > 2);
    if (!polys.length) continue;
    const id = `r${r.Id}`;
    areas.push({
      id, kind: "region", name: r.Name,
      url: `https://www.varsom.no/snoskred/varsling/varsel/${encodeURIComponent(r.Name)}`,
    });
    samplePoints(polys, perRegion).forEach((p, i) => points.push({ id: `${id}-${i}`, areaId: id, ...p }));
  }
  return { areas, points };
}

/** Alpinanlegg fra Fnugg: koordinat og snø som anlegget selv har rapportert. */
export function parseFnugg(json: any): { areas: Area[]; points: Point[]; observed: Observed[] } {
  const areas: Area[] = [], points: Point[] = [], observed: Observed[] = [];
  for (const h of json?.hits?.hits ?? []) {
    const s = h?._source;
    const loc = s?.location;
    const path: string = s?.site_path ?? "";
    if (!s?.name || !Number.isFinite(loc?.lat) || !Number.isFinite(loc?.lon)) continue;
    if (/sommer/i.test(path) || /bike ?park/i.test(s.name)) continue; // sommeranlegg
    const slug = path.replace(/\//g, "") || String(h._id);
    const id = `f${slug}`;
    areas.push({ id, kind: "resort", name: s.name, url: `https://fnugg.no${path || "/"}` });
    points.push({ id: `${id}-0`, areaId: id, lat: round4(loc.lat), lon: round4(loc.lon) });
    const top = s?.conditions?.combined?.top;
    observed.push({
      areaId: id,
      snowToday: Number.isFinite(top?.snow?.today) ? top.snow.today : null,
      powderAlarm: top?.powder_alarm === true,
      reportedAt: top?.snow?.last_updated ?? top?.last_updated ?? null,
    });
  }
  return { areas, points, observed };
}

const round4 = (x: number) => Math.round(x * 1e4) / 1e4;

/** MET krever identifiserende User-Agent og at svar caches til «Expires». */
export async function fetchMet(p: Point, userAgent: string, lastModified?: string | null) {
  const headers: Record<string, string> = { "User-Agent": userAgent };
  if (lastModified) headers["If-Modified-Since"] = lastModified;
  const res = await fetch(`${MET_URL}?lat=${p.lat}&lon=${p.lon}`, { headers });
  const expires = Date.parse(res.headers.get("Expires") ?? "") || Date.now() + 30 * 60e3;
  // Minst 30 min cache for Norden, jf. METs vilkår.
  const exp = Math.max(expires, Date.now() + 30 * 60e3);
  if (res.status === 304) return { notModified: true as const, expires: exp };
  if (!res.ok) throw new Error(`MET ${res.status} for ${p.id}`);
  return { notModified: false as const, json: await res.json(), expires: exp,
           lastModified: res.headers.get("Last-Modified") };
}
