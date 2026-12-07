// Pudderalarm: varsler når det er meldt eller målt mye nysnø i norske
// toppturområder (Varsom-regioner) og alpinanlegg (Fnugg).
import { fetchMet, FNUGG_SEARCH, NVE_REGIONS, parseFnugg, parseRegions, Area, Point, Observed } from "./sources";
import { summarize } from "./snow";
import { AreaStatus, Subscriber, hitsFor, telegramText, emailContent, forecastFor } from "./alerts";
import { sendTelegram, sendEmail } from "./channels";
import { renderPage, renderMessage } from "./page";

export interface Env {
  DB: D1Database;
  SITE_URL: string;          // offentlig adresse til Workeren, f.eks. https://pudderalarm.example.com
  MET_USER_AGENT: string;    // f.eks. "pudderalarm/1.0 deg@example.com" (påkrevd av MET)
  EMAIL_FROM: string;        // f.eks. "Pudderalarm <varsel@ditt-domene.no>"
  TELEGRAM_BOT: string;      // brukernavn uten @
  BATCH_SIZE?: string;       // punkter per kjøring (gratisplan: hold lavt)
  SUBREQUEST_BUDGET?: string;
  USE_FNUGG?: string;        // "true" for å ta med alpinanlegg fra Fnugg
  TELEGRAM_TOKEN: string;    // secret
  TELEGRAM_SECRET: string;   // secret, også brukt i setWebhook
  RESEND_API_KEY: string;    // secret
  ADMIN_KEY: string;         // secret, for /admin/*
}

const HOUR = 3600e3;

export default {
  async scheduled(_ev: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(run(env));
  },
  async fetch(req: Request, env: Env): Promise<Response> {
    try { return await route(req, env); }
    catch (e) { console.error(e); return new Response("Noe gikk galt.", { status: 500 }); }
  },
};

// ---------------------------------------------------------------- planlagt jobb

class Budget {
  used = 0;
  constructor(public max: number) {}
  take(n = 1) { if (this.used + n > this.max) return false; this.used += n; return true; }
}

export async function run(env: Env) {
  const budget = new Budget(Number(env.SUBREQUEST_BUDGET ?? 45));
  const now = Date.now();
  const st = await getState(env);

  if (now - Number(st.refreshed_at ?? 0) > 24 * HOUR) {
    await refreshAreas(env, budget);
    await setState(env, "refreshed_at", String(now));
    return; // tung jobb; resten tas i neste kjøring
  }
  if (env.USE_FNUGG === "true" && now - Number(st.fnugg_at ?? 0) > HOUR && budget.take()) {
    await refreshObserved(env);
    await setState(env, "fnugg_at", String(now));
  }
  await updateForecasts(env, budget, Number(env.BATCH_SIZE ?? 10));
  if (now - Number(st.eval_at ?? 0) > 55 * 60e3) {
    await evaluate(env);
    await setState(env, "eval_at", String(now));
  }
  await drainOutbox(env, budget);
}

async function refreshAreas(env: Env, budget: Budget) {
  const areas: Area[] = [], points: Point[] = [];
  let observed: Observed[] = [];
  if (budget.take()) {
    const r = await fetch(NVE_REGIONS, { headers: { accept: "application/json" } });
    if (r.ok) { const x = parseRegions(await r.json()); areas.push(...x.areas); points.push(...x.points); }
    else console.error("NVE", r.status);
  }
  if (env.USE_FNUGG === "true" && budget.take()) {
    const r = await fetch(FNUGG_SEARCH);
    if (r.ok) { const x = parseFnugg(await r.json()); areas.push(...x.areas); points.push(...x.points); observed = x.observed; }
    else console.error("Fnugg", r.status);
  }
  if (!areas.length) return;
  const now = Date.now();
  const stmts: D1PreparedStatement[] = [];
  for (const a of areas) stmts.push(env.DB.prepare(
    "INSERT INTO areas (id,kind,name,url,updated_at) VALUES (?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET kind=excluded.kind,name=excluded.name,url=excluded.url,updated_at=excluded.updated_at",
  ).bind(a.id, a.kind, a.name, a.url, now));
  for (const p of points) stmts.push(env.DB.prepare(
    "INSERT INTO points (id,area_id,lat,lon) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET area_id=excluded.area_id, " +
    "expires=CASE WHEN points.lat<>excluded.lat OR points.lon<>excluded.lon THEN 0 ELSE points.expires END, lat=excluded.lat, lon=excluded.lon",
  ).bind(p.id, p.areaId, p.lat, p.lon));
  stmts.push(...observedStmts(env, observed));
  // Fjern områder og punkter som ikke lenger finnes i kildene.
  // Bare for kildene som faktisk svarte, så et midlertidig brudd ikke sletter alt.
  const kinds = [...new Set(areas.map((a) => a.kind))];
  const ids = JSON.stringify(points.map((p) => p.id));
  for (const k of kinds) {
    stmts.push(env.DB.prepare("DELETE FROM areas WHERE kind=? AND updated_at<?").bind(k, now));
    stmts.push(env.DB.prepare(
      "DELETE FROM points WHERE area_id IN (SELECT id FROM areas WHERE kind=?) AND id NOT IN (SELECT value FROM json_each(?))",
    ).bind(k, ids));
  }
  stmts.push(env.DB.prepare("DELETE FROM points WHERE area_id NOT IN (SELECT id FROM areas)"));
  for (let i = 0; i < stmts.length; i += 90) await env.DB.batch(stmts.slice(i, i + 90));
}

function observedStmts(env: Env, obs: Observed[]) {
  const now = Date.now();
  return obs.map((o) => env.DB.prepare(
    "INSERT INTO observed (area_id,snow_today,powder_alarm,reported_at,updated_at) VALUES (?,?,?,?,?) " +
    "ON CONFLICT(area_id) DO UPDATE SET snow_today=excluded.snow_today,powder_alarm=excluded.powder_alarm,reported_at=excluded.reported_at,updated_at=excluded.updated_at",
  ).bind(o.areaId, o.snowToday, o.powderAlarm ? 1 : 0, o.reportedAt, now));
}

async function refreshObserved(env: Env) {
  const r = await fetch(FNUGG_SEARCH);
  if (!r.ok) { console.error("Fnugg", r.status); return; }
  const { observed } = parseFnugg(await r.json());
  const stmts = observedStmts(env, observed);
  for (let i = 0; i < stmts.length; i += 90) await env.DB.batch(stmts.slice(i, i + 90));
}

async function updateForecasts(env: Env, budget: Budget, max: number) {
  const due = await env.DB.prepare(
    "SELECT id, area_id AS areaId, lat, lon, last_modified AS lm FROM points WHERE expires < ? ORDER BY expires LIMIT ?",
  ).bind(Date.now(), max).all<Point & { lm: string | null }>();
  for (const p of due.results) {
    if (!budget.take()) break;
    try {
      const r = await fetchMet(p, env.MET_USER_AGENT, p.lm);
      if (r.notModified) {
        await env.DB.prepare("UPDATE points SET expires=?, fetched_at=? WHERE id=?").bind(r.expires, Date.now(), p.id).run();
        continue;
      }
      const s = summarize(r.json);
      await env.DB.prepare(
        "UPDATE points SET altitude=?, snow24=?, snow48=?, snow72=?, rain72=?, temp_min=?, peak_start=?, expires=?, last_modified=?, fetched_at=? WHERE id=?",
      ).bind(s.altitude, s.snow24, s.snow48, s.snow72, s.rain72, s.tempMin72, s.peakStart, r.expires, r.lastModified, Date.now(), p.id).run();
    } catch (e) {
      console.error(e);
      // Prøv igjen om 30 min.
      await env.DB.prepare("UPDATE points SET expires=? WHERE id=?").bind(Date.now() + 30 * 60e3, p.id).run();
    }
  }
}

/** Ett tall per område: høyeste verdi blant prøvepunktene (mest utsatt del av regionen). */
export async function areaStatus(env: Env): Promise<AreaStatus[]> {
  const rows = await env.DB.prepare(`
    SELECT a.id, a.kind, a.name, a.url,
      COALESCE(MAX(p.snow24),0) snow24, COALESCE(MAX(p.snow48),0) snow48, COALESCE(MAX(p.snow72),0) snow72,
      COALESCE(MAX(p.rain72),0) rain72, MIN(p.temp_min) tempMin, MAX(p.altitude) altitude,
      MIN(p.peak_start) peakStart, MIN(p.fetched_at) fetchedAt,
      o.snow_today snowToday, COALESCE(o.powder_alarm,0) powderAlarm, o.reported_at reportedAt
    FROM areas a LEFT JOIN points p ON p.area_id=a.id LEFT JOIN observed o ON o.area_id=a.id
    GROUP BY a.id`).all<any>();
  return rows.results.map((r) => ({ ...r, powderAlarm: !!r.powderAlarm }));
}

async function evaluate(env: Env) {
  const areas = await areaStatus(env);
  const subs = await env.DB.prepare("SELECT * FROM subscribers WHERE confirmed=1").all<Subscriber>();
  const now = Date.now();
  for (const s of subs.results) {
    const sentRows = await env.DB.prepare("SELECT area_id, amount, sent_at FROM sent WHERE subscriber_id=?").bind(s.id).all<any>();
    const sent = new Map(sentRows.results.map((r) => [r.area_id as string, { amount: r.amount as number, at: r.sent_at as number }]));
    const hits = hitsFor(s, areas, sent, now);
    if (!hits.length) continue;
    const stmts: D1PreparedStatement[] = hits.map((h) => env.DB.prepare(
      "INSERT INTO sent (subscriber_id,area_id,amount,sent_at) VALUES (?,?,?,?) ON CONFLICT(subscriber_id,area_id) DO UPDATE SET amount=excluded.amount,sent_at=excluded.sent_at",
    ).bind(s.id, h.area.id, h.amount, now));
    if (s.channel === "telegram") {
      stmts.push(outbox(env, "telegram", s.address, null, telegramText(hits, s.horizon, env.SITE_URL), null, null));
    } else {
      const unsub = `${env.SITE_URL}/unsubscribe?token=${s.token}`;
      const m = emailContent(hits, s.horizon, unsub, env.SITE_URL);
      stmts.push(outbox(env, "email", s.address, m.subject, m.text, m.html, s.token));
    }
    await env.DB.batch(stmts);
  }
}

function outbox(env: Env, ch: string, addr: string, subject: string | null, body: string, html: string | null, token: string | null) {
  return env.DB.prepare("INSERT INTO outbox (channel,address,subject,body,html,token,created_at) VALUES (?,?,?,?,?,?,?)")
    .bind(ch, addr, subject, body, html, token, Date.now());
}

async function drainOutbox(env: Env, budget: Budget) {
  const rows = await env.DB.prepare("SELECT * FROM outbox WHERE attempts<5 ORDER BY id LIMIT 40").all<any>();
  for (const m of rows.results) {
    if (!budget.take()) break;
    try {
      if (m.channel === "telegram") await sendTelegram(env.TELEGRAM_TOKEN, m.address, m.body);
      else await sendEmail(env.RESEND_API_KEY, env.EMAIL_FROM, m.address, m.subject, m.body, m.html,
        m.token ? `${env.SITE_URL}/unsubscribe?token=${m.token}` : undefined);
      await env.DB.prepare("DELETE FROM outbox WHERE id=?").bind(m.id).run();
    } catch (e) {
      console.error(e);
      await env.DB.prepare("UPDATE outbox SET attempts=attempts+1 WHERE id=?").bind(m.id).run();
    }
  }
}

async function getState(env: Env): Promise<Record<string, string>> {
  const r = await env.DB.prepare("SELECT key, value FROM state").all<{ key: string; value: string }>();
  return Object.fromEntries(r.results.map((x) => [x.key, x.value]));
}
async function setState(env: Env, key: string, value: string) {
  await env.DB.prepare("INSERT INTO state (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(key, value).run();
}

// ---------------------------------------------------------------- HTTP

async function route(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const p = url.pathname;
  if (req.method === "GET" && p === "/") return html(renderPage(await areaStatus(env), env));
  if (req.method === "GET" && p === "/api/areas") return json(await areaStatus(env));
  if (req.method === "POST" && p === "/api/subscribe") return subscribeEmail(req, env);
  if (req.method === "GET" && p === "/confirm") return confirm(url, env);
  if (p === "/unsubscribe") return unsubscribe(req, url, env);
  if (req.method === "POST" && p === "/telegram") return telegram(req, env);
  if (p.startsWith("/admin/")) return admin(req, url, env);
  return new Response("Fant ikke siden.", { status: 404 });
}

const html = (body: string, status = 200) => new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8" } });
const json = (x: unknown) => new Response(JSON.stringify(x), { headers: { "content-type": "application/json" } });
const token = () => [...crypto.getRandomValues(new Uint8Array(18))].map((b) => b.toString(16).padStart(2, "0")).join("");

export type Prefs = { areas: string; kinds: string; threshold: number; horizon: 24 | 48 | 72; observed: number };

export function parsePrefs(f: FormData | URLSearchParams): Prefs {
  const kinds = f.getAll("kinds").map(String).filter((k) => k === "region" || k === "resort");
  const areas = f.getAll("areas").map(String).filter((a) => /^[rf][\w-]{1,60}$/.test(a));
  const threshold = Math.min(100, Math.max(5, Number(f.get("threshold")) || 20));
  const h = Number(f.get("horizon"));
  return {
    areas: areas.length ? JSON.stringify(areas) : "*",
    kinds: (kinds.length ? kinds : ["region", "resort"]).join(","),
    threshold, horizon: (h === 24 || h === 72 ? h : 48) as 24 | 48 | 72,
    observed: f.get("observed") === "on" ? 1 : 0,
  };
}

async function subscribeEmail(req: Request, env: Env) {
  const f = await req.formData();
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(email)) return html(renderMessage("Ugyldig e-postadresse.", env), 400);
  if (f.get("website")) return html(renderMessage("Takk!", env)); // honningkrukke mot roboter
  const pr = parsePrefs(f);
  const t = token();
  await env.DB.prepare(
    "INSERT INTO subscribers (channel,address,token,confirmed,areas,kinds,threshold,horizon,observed,created_at) VALUES ('email',?,?,0,?,?,?,?,?,?) " +
    "ON CONFLICT(channel,address) DO UPDATE SET token=excluded.token, confirmed=0, areas=excluded.areas, kinds=excluded.kinds, threshold=excluded.threshold, horizon=excluded.horizon, observed=excluded.observed",
  ).bind(email, t, pr.areas, pr.kinds, pr.threshold, pr.horizon, pr.observed, Date.now()).run();
  const link = `${env.SITE_URL}/confirm?token=${t}`;
  try {
    await sendEmail(env.RESEND_API_KEY, env.EMAIL_FROM, email, "Bekreft pudderalarmen",
      `Trykk på lenken for å starte varslene:\n${link}\n\nHar du ikke bedt om dette, kan du se bort fra e-posten.`,
      `<p>Trykk på lenken for å starte varslene:</p><p><a href="${link}">Bekreft pudderalarmen</a></p><p style="color:#555">Har du ikke bedt om dette, kan du se bort fra e-posten.</p>`);
  } catch (e) {
    console.error(e);
    return html(renderMessage("Vi fikk ikke sendt bekreftelsen akkurat nå. Prøv igjen om litt.", env), 502);
  }
  return html(renderMessage("Nesten ferdig! Vi har sendt deg en e-post med en bekreftelseslenke.", env));
}

async function confirm(url: URL, env: Env) {
  const t = url.searchParams.get("token") ?? "";
  const r = await env.DB.prepare("UPDATE subscribers SET confirmed=1 WHERE token=? AND channel='email'").bind(t).run();
  return html(renderMessage(r.meta.changes ? "Pudderalarmen er på. Du får e-post når det kommer pudder." : "Lenken er ugyldig eller utløpt.", env));
}

async function unsubscribe(req: Request, url: URL, env: Env) {
  const t = url.searchParams.get("token") ?? "";
  if (req.method === "GET") {
    return html(renderMessage(`Vil du stoppe pudderalarmen?<form method="post"><button>Meld meg av</button></form>`, env, true));
  }
  await env.DB.prepare("DELETE FROM subscribers WHERE token=?").bind(t).run();
  return html(renderMessage("Du er meldt av og får ikke flere varsler.", env));
}

// ---------------------------------------------------------------- Telegram

async function telegram(req: Request, env: Env) {
  if (req.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.TELEGRAM_SECRET) return new Response("forbidden", { status: 403 });
  const upd: any = await req.json();
  const msg = upd?.message;
  const chatId = msg?.chat?.id;
  const text: string = (msg?.text ?? "").trim();
  if (!chatId || !text.startsWith("/")) return new Response("ok");
  const reply = await handleCommand(env, String(chatId), text);
  // Svar alltid 200, ellers sender Telegram samme melding på nytt.
  if (reply) await sendTelegram(env.TELEGRAM_TOKEN, String(chatId), reply).catch((e) => console.error(e));
  return new Response("ok");
}

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
  .replace(/ø/g, "o").replace(/æ/g, "ae").replace(/å/g, "a");

export async function handleCommand(env: Env, chatId: string, text: string): Promise<string> {
  const [cmdRaw, ...rest] = text.split(/\s+/);
  const cmd = cmdRaw.split("@")[0].toLowerCase();
  const arg = rest.join(" ").trim();
  const sub = await env.DB.prepare("SELECT * FROM subscribers WHERE channel='telegram' AND address=?").bind(chatId).first<Subscriber>();

  const upsert = (fields: Partial<Prefs>) => {
    const cur: Prefs = sub ?? { areas: "*", kinds: "region,resort", threshold: 20, horizon: 48, observed: 1 };
    const n = { ...cur, ...fields };
    return env.DB.prepare(
      "INSERT INTO subscribers (channel,address,token,confirmed,areas,kinds,threshold,horizon,observed,created_at) VALUES ('telegram',?,?,1,?,?,?,?,?,?) " +
      "ON CONFLICT(channel,address) DO UPDATE SET confirmed=1, areas=excluded.areas, kinds=excluded.kinds, threshold=excluded.threshold, horizon=excluded.horizon, observed=excluded.observed",
    ).bind(chatId, token(), n.areas, n.kinds, n.threshold, n.horizon, n.observed, Date.now()).run();
  };

  switch (cmd) {
    case "/start":
    case "/hjelp":
      return HELP;
    case "/abonner": {
      // /abonner alle 20   eller   /abonner lyngen, hemsedal 25
      const m = arg.match(/(\d{1,3})\s*(cm)?\s*$/);
      const threshold = m ? Math.min(100, Math.max(5, Number(m[1]))) : undefined;
      const names = (m ? arg.slice(0, m.index) : arg).split(",").map((s) => s.trim()).filter(Boolean);
      let areas = "*";
      if (names.length && !(names.length === 1 && norm(names[0]) === "alle")) {
        const all = await env.DB.prepare("SELECT id, name FROM areas").all<{ id: string; name: string }>();
        const ids = new Set<string>();
        const missing: string[] = [];
        for (const n of names) {
          const found = all.results.filter((a) => norm(a.name).includes(norm(n)));
          if (found.length) found.forEach((a) => ids.add(a.id)); else missing.push(n);
        }
        if (!ids.size) return `Fant ingen områder som passer: ${escT(missing.join(", "))}. Prøv /omrader &lt;søk&gt;.`;
        areas = JSON.stringify([...ids]);
        await upsert({ areas, ...(threshold ? { threshold } : {}) });
        return `Pudderalarm er på for ${ids.size} område(r)` + (missing.length ? ` (fant ikke: ${escT(missing.join(", "))})` : "") + `.\n\n${await statusText(env, chatId)}`;
      }
      await upsert({ areas, ...(threshold ? { threshold } : {}) });
      return `Pudderalarm er på for hele Norge.\n\n${await statusText(env, chatId)}`;
    }
    case "/terskel": {
      const n = Number(arg.replace(/cm/i, ""));
      if (!Number.isFinite(n) || n < 5 || n > 100) return "Skriv for eksempel /terskel 25 (mellom 5 og 100 cm).";
      await upsert({ threshold: Math.round(n) });
      return `Terskel satt til ${Math.round(n)} cm.`;
    }
    case "/horisont": {
      const h = Number(arg.replace(/t/i, ""));
      if (![24, 48, 72].includes(h)) return "Velg 24, 48 eller 72, for eksempel /horisont 48.";
      await upsert({ horizon: h as 24 | 48 | 72 });
      return `Varsler nå når prognosen for de neste ${h} timene når terskelen.`;
    }
    case "/type": {
      const a = norm(arg);
      const kinds = a.startsWith("topp") ? "region" : a.startsWith("alp") ? "resort" : a.startsWith("begge") ? "region,resort" : null;
      if (!kinds) return "Skriv /type topptur, /type alpint eller /type begge.";
      await upsert({ kinds });
      return `Varsler for ${kinds === "region" ? "toppturområder" : kinds === "resort" ? "alpinanlegg" : "både topptur og alpint"}.`;
    }
    case "/malt": {
      const on = /^(på|pa|on|ja)$/i.test(arg);
      const off = /^(av|off|nei)$/i.test(arg);
      if (!on && !off) return "Skriv /malt på eller /malt av (varsel når et anlegg selv melder pudderalarm).";
      await upsert({ observed: on ? 1 : 0 });
      return on ? "Du varsles også når anleggene selv melder pudderalarm." : "Du varsles bare ut fra prognoser.";
    }
    case "/omrader": {
      const all = await env.DB.prepare("SELECT name, kind FROM areas ORDER BY kind DESC, name").all<{ name: string; kind: string }>();
      const q = norm(arg);
      const list = all.results.filter((a) => !q || norm(a.name).includes(q));
      if (!list.length) return "Fant ingen områder.";
      const fmt = (k: string) => list.filter((a) => a.kind === k).map((a) => escT(a.name)).join(", ");
      const s = `<b>Topptur (Varsom-regioner):</b> ${fmt("region") || "–"}\n\n<b>Alpinanlegg:</b> ${fmt("resort") || "–"}`;
      return s.length > 3900 ? s.slice(0, 3900) + "… (søk med /omrader &lt;navn&gt;)" : s;
    }
    case "/topp": {
      const st = (await areaStatus(env)).sort((a, b) => b.snow48 - a.snow48).slice(0, 10);
      return "<b>Mest nysnø neste 48 t (prognose)</b>\n" +
        st.map((a, i) => `${i + 1}. ${escT(a.name)}: ${Math.round(a.snow48)} cm`).join("\n");
    }
    case "/status":
      return sub ? statusText(env, chatId) : "Du har ingen pudderalarm ennå. Skriv /abonner alle 20.";
    case "/stopp":
      await env.DB.prepare("DELETE FROM subscribers WHERE channel='telegram' AND address=?").bind(chatId).run();
      return "Pudderalarmen er stoppet. Skriv /abonner for å starte igjen.";
    default:
      return HELP;
  }
}

const escT = (t: string) => t.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]!));

async function statusText(env: Env, chatId: string) {
  const s = await env.DB.prepare("SELECT * FROM subscribers WHERE channel='telegram' AND address=?").bind(chatId).first<Subscriber>();
  if (!s) return "Ingen pudderalarm.";
  let where = "hele Norge";
  if (s.areas !== "*") {
    const ids = JSON.parse(s.areas) as string[];
    const r = await env.DB.prepare("SELECT name FROM areas WHERE id IN (SELECT value FROM json_each(?))").bind(s.areas).all<{ name: string }>();
    where = `${ids.length} område(r): ${r.results.map((x) => escT(x.name)).join(", ")}`;
  }
  const kinds = s.kinds === "region" ? "topptur" : s.kinds === "resort" ? "alpint" : "topptur og alpint";
  return `<b>Din pudderalarm</b>\nOmråder: ${where}\nType: ${kinds}\nTerskel: ${s.threshold} cm\nPrognose: neste ${s.horizon} t\n` +
    `Anleggenes egne målinger: ${s.observed ? "på" : "av"}`;
}

const HELP = `<b>Pudderalarm</b> ❄️
Varsler når det er meldt mye nysnø i toppturområder (Varsoms regioner) og alpinanlegg i Norge.

/abonner alle 20 – hele Norge, 20 cm
/abonner lyngen, hemsedal 25 – bestemte områder
/omrader [søk] – vis områder
/terskel 25 – antall cm
/horisont 24|48|72 – timer fram i tid
/type topptur|alpint|begge
/malt på|av – også anleggenes egne målinger
/topp – mest nysnø nå
/status – dine innstillinger
/stopp – slå av

Snømengden er beregnet fra METs prognoser og er et anslag. Sjekk alltid skredvarselet på varsom.no.`;

// ---------------------------------------------------------------- admin

async function admin(req: Request, url: URL, env: Env) {
  if (!env.ADMIN_KEY || req.headers.get("authorization") !== `Bearer ${env.ADMIN_KEY}`) return new Response("forbidden", { status: 403 });
  const budget = new Budget(1000);
  switch (url.pathname) {
    case "/admin/webhook": {
      const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/setWebhook`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: `${env.SITE_URL}/telegram`, secret_token: env.TELEGRAM_SECRET, allowed_updates: ["message"] }),
      });
      return new Response(await r.text(), { status: r.status });
    }
    case "/admin/refresh": await refreshAreas(env, budget); await setState(env, "refreshed_at", String(Date.now())); return json({ ok: true });
    case "/admin/run": await run(env); return json({ ok: true });
    case "/admin/stats": {
      const c = await env.DB.prepare(
        "SELECT (SELECT COUNT(*) FROM areas) areas, (SELECT COUNT(*) FROM points) points, (SELECT COUNT(*) FROM points WHERE fetched_at IS NOT NULL) fetched, " +
        "(SELECT COUNT(*) FROM subscribers WHERE confirmed=1) subscribers, (SELECT COUNT(*) FROM outbox) outbox").first();
      return json(c);
    }
  }
  return new Response("ukjent", { status: 404 });
}

export { forecastFor };
