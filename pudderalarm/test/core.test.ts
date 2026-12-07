import { describe, it, expect } from "vitest";
import { parsePolygon, inside, samplePoints } from "../src/geo";
import { summarize, snowRatio } from "../src/snow";
import { parseRegions, parseFnugg } from "../src/sources";
import { hitsFor, telegramText, emailContent, AreaStatus, Subscriber } from "../src/alerts";
import { parsePrefs } from "../src/index";

// Utdrag i samme format som NVE oppgir (lat,lon par skilt med mellomrom).
const LYNGEN = "69.940282270703,20.4988153870905 69.7634058015757,20.3840438155779 69.6944658117634,20.4273259854984 " +
  "69.40,20.30 69.30,20.90 69.60,21.20 69.90,21.00 69.940282270703,20.4988153870905";

describe("geo", () => {
  it("tolker NVE-polygon med lat først", () => {
    const p = parsePolygon(LYNGEN);
    expect(p[0]).toEqual({ lat: 69.940282270703, lon: 20.4988153870905 });
    expect(p.length).toBe(8);
  });
  it("punkt i polygon", () => {
    const p = parsePolygon(LYNGEN);
    expect(inside({ lat: 69.6, lon: 20.7 }, p)).toBe(true);
    expect(inside({ lat: 68.0, lon: 20.7 }, p)).toBe(false);
  });
  it("velger spredte punkter inne i regionen, maks 4 desimaler", () => {
    const poly = parsePolygon(LYNGEN);
    const pts = samplePoints([poly], 4);
    expect(pts.length).toBe(4);
    for (const q of pts) {
      expect(inside(q, poly)).toBe(true);
      expect(String(q.lat).split(".")[1]?.length ?? 0).toBeLessThanOrEqual(4);
    }
    expect(new Set(pts.map((q) => `${q.lat},${q.lon}`)).size).toBe(4);
  });
});

// MET compact: 1-timers steg først, deretter 6-timers steg.
function met(now: number, steps: { h: number; t: number; mm1?: number; mm6?: number }[], alt = 812) {
  return {
    geometry: { type: "Point", coordinates: [8.21, 62.27, alt] },
    properties: {
      timeseries: steps.map((s) => ({
        time: new Date(now + s.h * 3600e3).toISOString(),
        data: {
          instant: { details: { air_temperature: s.t } },
          ...(s.mm1 !== undefined ? { next_1_hours: { details: { precipitation_amount: s.mm1 } } } : {}),
          ...(s.mm6 !== undefined ? { next_6_hours: { details: { precipitation_amount: s.mm6 } } } : {}),
        },
      })),
    },
  };
}

describe("snø fra MET", () => {
  const now = Date.parse("2026-12-07T06:00:00Z");
  it("forholdstall etter temperatur", () => {
    expect(snowRatio(1)).toBe(0);
    expect(snowRatio(0.5)).toBe(0.7);
    expect(snowRatio(-2)).toBe(1);
    expect(snowRatio(-5)).toBe(1.2);
    expect(snowRatio(-10)).toBe(1.5);
  });
  it("summerer timer og 6-timersperioder uten dobbelttelling", () => {
    const steps = [];
    for (let h = 0; h < 60; h++) steps.push({ h, t: -2, mm1: 1, mm6: 6 }); // 60 t med 1 mm/t ved -2 °C
    steps.push({ h: 60, t: -2, mm6: 6 }, { h: 66, t: -2, mm6: 6 }, { h: 72, t: -2, mm6: 6 });
    const s = summarize(met(now, steps), now);
    expect(s.snow24).toBe(24);
    expect(s.snow48).toBe(48);
    expect(s.snow72).toBe(72);
    expect(s.altitude).toBe(812);
    expect(s.peakStart).toBe(new Date(now).toISOString());
  });
  it("regn over +0,5 °C teller ikke som snø", () => {
    const s = summarize(met(now, [{ h: 0, t: 3, mm1: 4 }, { h: 1, t: -4, mm1: 2 }]), now);
    expect(s.snow24).toBe(2.4);
    expect(s.rain72).toBe(4);
    expect(s.tempMin72).toBe(-4);
  });
  it("tåler tomt svar", () => {
    expect(summarize({}, now).snow72).toBe(0);
  });
});

describe("kilder", () => {
  it("bare A-regioner, med punkter", () => {
    const { areas, points } = parseRegions([
      { Id: 3010, Name: "Lyngen", TypeName: "A", Polygon: [LYNGEN] },
      { Id: 3005, Name: "Øst-Finnmark", TypeName: "B", Polygon: [LYNGEN] },
    ]);
    expect(areas.map((a) => a.id)).toEqual(["r3010"]);
    expect(areas[0].url).toBe("https://www.varsom.no/snoskred/varsling/varsel/Lyngen");
    expect(points.length).toBe(4);
    expect(points[0].id).toBe("r3010-0");
  });
  it("Fnugg: koordinat, målt snø og pudderalarm; hopper over sommeranlegg", () => {
    const x = parseFnugg({ hits: { hits: [
      { _id: "1", _source: { name: "Bjorli Skisenter", site_path: "/bjorli/", location: { lat: 62.2654627, lon: 8.2128862 },
        conditions: { combined: { top: { powder_alarm: true, snow: { today: 25, last_updated: "2026-12-06T08:18:16Z" } } } } } },
      { _id: "2", _source: { name: "Nesfjellet Bike Park", site_path: "/nesfjelletsommer/", location: { lat: 60, lon: 9 } } },
      { _id: "3", _source: { name: "Uten posisjon", site_path: "/x/" } },
    ] } });
    expect(x.areas).toEqual([{ id: "fbjorli", kind: "resort", name: "Bjorli Skisenter", url: "https://fnugg.no/bjorli/" }]);
    expect(x.points[0]).toEqual({ id: "fbjorli-0", areaId: "fbjorli", lat: 62.2655, lon: 8.2129 });
    expect(x.observed[0]).toEqual({ areaId: "fbjorli", snowToday: 25, powderAlarm: true, reportedAt: "2026-12-06T08:18:16Z" });
  });
});

const now = Date.parse("2026-12-07T06:00:00Z");
const area = (o: Partial<AreaStatus>): AreaStatus => ({
  id: "r3010", kind: "region", name: "Lyngen", url: "https://www.varsom.no/x", snow24: 0, snow48: 0, snow72: 0,
  rain72: 0, tempMin: -6, altitude: 900, peakStart: null, fetchedAt: now - 3600e3,
  snowToday: null, powderAlarm: false, reportedAt: null, ...o,
});
const sub = (o: Partial<Subscriber>): Subscriber => ({
  id: 1, channel: "telegram", address: "42", token: "t", areas: "*", kinds: "region,resort",
  threshold: 20, horizon: 48, observed: 1, ...o,
});

describe("varsler", () => {
  it("prognose over terskel gir treff, sortert", () => {
    const h = hitsFor(sub({}), [area({ snow48: 25 }), area({ id: "r3011", name: "Tromsø", snow48: 40 }), area({ id: "r1", snow48: 10 })], new Map(), now);
    expect(h.map((x) => x.area.name)).toEqual(["Tromsø", "Lyngen"]);
  });
  it("gamle prognoser ignoreres", () => {
    expect(hitsFor(sub({}), [area({ snow48: 50, fetchedAt: now - 7 * 3600e3 })], new Map(), now)).toEqual([]);
  });
  it("filtrerer på område og type", () => {
    const a = [area({ snow48: 30 }), area({ id: "fhemsedal", kind: "resort", name: "Hemsedal", snow48: 30 })];
    expect(hitsFor(sub({ areas: '["fhemsedal"]' }), a, new Map(), now).map((x) => x.area.id)).toEqual(["fhemsedal"]);
    expect(hitsFor(sub({ kinds: "region" }), a, new Map(), now).map((x) => x.area.id)).toEqual(["r3010"]);
  });
  it("målt pudderalarm fra anlegg", () => {
    const a = [area({ id: "fbjorli", kind: "resort", name: "Bjorli", snowToday: 12, powderAlarm: true, reportedAt: new Date(now - 3600e3).toISOString() })];
    expect(hitsFor(sub({}), a, new Map(), now)[0]).toMatchObject({ source: "målt", amount: 12 });
    expect(hitsFor(sub({ observed: 0 }), a, new Map(), now)).toEqual([]);
  });
  it("varsler ikke samme område igjen innen 24 t uten minst 10 cm mer", () => {
    const sent = new Map([["r3010", { amount: 25, at: now - 2 * 3600e3 }]]);
    expect(hitsFor(sub({}), [area({ snow48: 30 })], sent, now)).toEqual([]);
    expect(hitsFor(sub({}), [area({ snow48: 36 })], sent, now).length).toBe(1);
    const old = new Map([["r3010", { amount: 25, at: now - 25 * 3600e3 }]]);
    expect(hitsFor(sub({}), [area({ snow48: 26 })], old, now).length).toBe(1);
  });
  it("meldinger escaper navn og har avmelding", () => {
    const h = hitsFor(sub({}), [area({ name: "A<b>&", snow48: 30, rain72: 8 })], new Map(), now);
    const t = telegramText(h, 48, "https://p.example");
    expect(t).toContain("A&lt;b&gt;&amp;");
    expect(t).toContain("8 mm regn");
    const e = emailContent(h, 48, "https://p.example/unsubscribe?token=t", "https://p.example");
    expect(e.subject).toBe("Pudderalarm: A<b>& 30 cm");
    expect(e.html).toContain("unsubscribe?token=t");
    expect(e.html).not.toContain("A<b>");
  });
});

describe("skjema", () => {
  it("leser og begrenser valg", () => {
    const f = new URLSearchParams("kinds=region&areas=r3010&areas=bad id&threshold=500&horizon=24&observed=on");
    expect(parsePrefs(f)).toEqual({ areas: '["r3010"]', kinds: "region", threshold: 100, horizon: 24, observed: 1 });
    expect(parsePrefs(new URLSearchParams(""))).toEqual({ areas: "*", kinds: "region,resort", threshold: 20, horizon: 48, observed: 0 });
  });
});
