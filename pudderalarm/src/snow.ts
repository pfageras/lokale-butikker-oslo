// Beregner antatt nysnø (cm) fra METs Locationforecast 2.0 (compact).
//
// Nedbør regnes som snø når lufttemperaturen er +0,5 °C eller lavere, samme
// grense som NVEs seNorge-snømodell bruker. Omregning fra mm vann til cm snø
// avhenger av temperaturen (kald snø er luftigere). Dette er et anslag, ikke en måling.

export type SnowSummary = {
  snow24: number; // cm neste 24 t
  snow48: number;
  snow72: number;
  rain72: number; // mm nedbør som regn neste 72 t (varsel om at snøen kan bli våt)
  tempMin72: number | null;
  altitude: number | null; // modellhøyde METs svar gjelder for
  peakStart: string | null; // første time med snø neste 72 t
};

/** cm snø per mm vann ved gitt temperatur. */
export function snowRatio(t: number): number {
  if (t > 0.5) return 0;
  if (t > -1) return 0.7;
  if (t > -3) return 1.0;
  if (t > -8) return 1.2;
  return 1.5;
}

type Step = {
  time: string;
  data: {
    instant: { details: { air_temperature?: number } };
    next_1_hours?: { details: { precipitation_amount?: number } };
    next_6_hours?: { details: { precipitation_amount?: number } };
  };
};

export function summarize(json: any, now = Date.now()): SnowSummary {
  const steps: Step[] = json?.properties?.timeseries ?? [];
  const alt = json?.geometry?.coordinates?.[2];
  const out: SnowSummary = {
    snow24: 0, snow48: 0, snow72: 0, rain72: 0, tempMin72: null,
    altitude: Number.isFinite(alt) ? alt : null, peakStart: null,
  };
  const end72 = now + 72 * 3600e3;
  let covered = now; // tid som allerede er dekket av en tidligere periode

  for (const s of steps) {
    const t0 = Date.parse(s.time);
    if (t0 + 3600e3 <= now || t0 >= end72 || t0 < covered) continue;
    const temp = s.data.instant.details.air_temperature;
    if (temp === undefined) continue;
    const one = s.data.next_1_hours?.details.precipitation_amount;
    const six = s.data.next_6_hours?.details.precipitation_amount;
    let mm: number, hours: number;
    if (one !== undefined) { mm = one; hours = 1; }
    else if (six !== undefined) { mm = six; hours = 6; }
    else continue;
    covered = t0 + hours * 3600e3;
    out.tempMin72 = out.tempMin72 === null ? temp : Math.min(out.tempMin72, temp);

    const cm = mm * snowRatio(temp);
    if (cm === 0) { out.rain72 += mm; continue; }
    if (!out.peakStart && cm >= 0.5) out.peakStart = s.time;
    // Fordel perioden riktig over 24/48/72-grensene.
    for (let h = 0; h < hours; h++) {
      const ts = t0 + h * 3600e3;
      if (ts < now - 3600e3 || ts >= end72) continue;
      const part = cm / hours;
      if (ts < now + 24 * 3600e3) out.snow24 += part;
      if (ts < now + 48 * 3600e3) out.snow48 += part;
      out.snow72 += part;
    }
  }
  const r = (x: number) => Math.round(x * 10) / 10;
  out.snow24 = r(out.snow24); out.snow48 = r(out.snow48); out.snow72 = r(out.snow72); out.rain72 = r(out.rain72);
  return out;
}
