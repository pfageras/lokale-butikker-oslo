// Vurderer hvem som skal varsles, og lager meldingene.

export type AreaStatus = {
  id: string; kind: "region" | "resort"; name: string; url: string;
  snow24: number; snow48: number; snow72: number; rain72: number;
  tempMin: number | null; altitude: number | null; peakStart: string | null;
  fetchedAt: number | null;
  snowToday: number | null; powderAlarm: boolean; reportedAt: string | null;
};

export type Subscriber = {
  id: number; channel: "telegram" | "email"; address: string; token: string;
  areas: string; kinds: string; threshold: number; horizon: 24 | 48 | 72; observed: number;
};

export type Hit = { area: AreaStatus; amount: number; source: "prognose" | "målt" };

export const RESEND_DELTA = 10; // cm mer enn sist før et område varsles på nytt innen 24 t
const DAY = 24 * 3600e3;

export function forecastFor(a: AreaStatus, h: number) {
  return h <= 24 ? a.snow24 : h <= 48 ? a.snow48 : a.snow72;
}

export function wants(s: Subscriber, a: AreaStatus): boolean {
  if (!s.kinds.split(",").includes(a.kind)) return false;
  if (s.areas === "*") return true;
  try { return (JSON.parse(s.areas) as string[]).includes(a.id); } catch { return false; }
}

/** Finner treff for én abonnent, uten områder som nylig er varslet. */
export function hitsFor(
  s: Subscriber, areas: AreaStatus[], sent: Map<string, { amount: number; at: number }>, now = Date.now(),
): Hit[] {
  const hits: Hit[] = [];
  for (const a of areas) {
    if (!wants(s, a)) continue;
    // Prognose: bare ferske prognoser (hentet siste 6 t).
    const fresh = a.fetchedAt !== null && now - a.fetchedAt < 6 * 3600e3;
    const f = fresh ? forecastFor(a, s.horizon) : 0;
    let hit: Hit | null = f >= s.threshold ? { area: a, amount: f, source: "prognose" } : null;
    // Målt: anlegget har meldt pudderalarm eller nok nysnø siste døgn.
    if (s.observed && a.kind === "resort") {
      const recent = a.reportedAt && now - Date.parse(a.reportedAt) < DAY;
      const measured = a.snowToday ?? 0;
      if (recent && (a.powderAlarm || measured >= s.threshold)) {
        const amt = Math.max(measured, hit?.amount ?? 0);
        hit = { area: a, amount: amt, source: "målt" };
      }
    }
    if (!hit) continue;
    const prev = sent.get(a.id);
    if (prev && now - prev.at < DAY && hit.amount < prev.amount + RESEND_DELTA) continue;
    hits.push(hit);
  }
  return hits.sort((x, y) => y.amount - x.amount);
}

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const cm = (x: number) => `${Math.round(x)} cm`;

function line(h: Hit, horizon: number) {
  const a = h.area;
  const extra: string[] = [];
  if (h.source === "målt") extra.push(a.powderAlarm ? "anlegget melder pudderalarm" : "målt av anlegget");
  else extra.push(`neste ${horizon} t`);
  if (a.tempMin !== null && h.source === "prognose") extra.push(`ned mot ${Math.round(a.tempMin)} °C`);
  if (a.altitude !== null && h.source === "prognose") extra.push(`ca. ${Math.round(a.altitude)} moh.`);
  if (a.rain72 >= 5) extra.push(`obs: ${Math.round(a.rain72)} mm regn også`);
  const kind = a.kind === "region" ? "Topptur" : "Alpint";
  return { kind, name: a.name, url: a.url, amount: cm(h.amount), extra: extra.join(", ") };
}

export function telegramText(hits: Hit[], horizon: number, siteUrl: string): string {
  const lines = hits.slice(0, 15).map((h) => {
    const l = line(h, horizon);
    return `❄️ <b>${esc(l.name)}</b> (${l.kind}): <b>${l.amount}</b> – ${esc(l.extra)}\n${esc(l.url)}`;
  });
  const more = hits.length > 15 ? `\n…og ${hits.length - 15} til.` : "";
  return `<b>Pudderalarm</b>\n\n${lines.join("\n\n")}${more}\n\nPrognosen er et anslag fra MET-data. ` +
    `Sjekk alltid skredvarselet på varsom.no.\nEndre: /status  ·  Stopp: /stopp\n${esc(siteUrl)}`;
}

export function emailContent(hits: Hit[], horizon: number, unsubscribeUrl: string, siteUrl: string) {
  const ls = hits.slice(0, 25).map((h) => line(h, horizon));
  const subject = `Pudderalarm: ${ls.slice(0, 3).map((l) => `${l.name} ${l.amount}`).join(", ")}`;
  const text = ls.map((l) => `${l.name} (${l.kind}): ${l.amount} – ${l.extra}\n${l.url}`).join("\n\n") +
    `\n\nPrognosen er et anslag fra MET-data. Sjekk alltid skredvarselet på varsom.no.\n` +
    `Endre varsler: ${siteUrl}\nMeld deg av: ${unsubscribeUrl}`;
  const html = `<div style="font-family:system-ui,sans-serif;max-width:560px">
<h2 style="margin:0 0 12px">Pudderalarm</h2>
${ls.map((l) => `<p style="margin:0 0 12px"><b><a href="${esc(l.url)}">${esc(l.name)}</a></b> (${l.kind}): <b>${l.amount}</b><br><span style="color:#555">${esc(l.extra)}</span></p>`).join("\n")}
<p style="color:#555;font-size:13px">Prognosen er et anslag fra MET-data, ikke en måling. Sjekk alltid skredvarselet på <a href="https://www.varsom.no">varsom.no</a>.</p>
<p style="font-size:13px"><a href="${esc(siteUrl)}">Endre varsler</a> · <a href="${esc(unsubscribeUrl)}">Meld deg av</a></p></div>`;
  return { subject, text, html };
}
