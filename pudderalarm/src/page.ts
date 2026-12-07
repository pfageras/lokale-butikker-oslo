// Offentlig side: hvor kommer snøen, og påmelding på e-post eller Telegram.
import type { AreaStatus } from "./alerts";

type PageEnv = { TELEGRAM_BOT: string; SITE_URL: string };

const esc = (t: unknown) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

const CSS = `
:root{color-scheme:light dark;--bg:light-dark(#eef3f8,#0c1622);--card:light-dark(#fff,#132233);--ink:light-dark(#0f1c2b,#e8f0f8);
--mut:light-dark(#566577,#9db0c4);--line:light-dark(#d7e1eb,#24384d);--acc:#2a6f97;--hot:#c0392b}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 system-ui,-apple-system,Segoe UI,sans-serif}
a{color:var(--acc)}.wrap{max-width:1040px;margin:0 auto;padding:clamp(20px,4vw,48px) max(4vw,16px)}
h1{font-size:clamp(32px,5vw,48px);line-height:1.05;margin:0 0 8px}h2{font-size:22px;margin:0 0 12px}
.lead{color:var(--mut);max-width:62ch;margin:0 0 24px}.grid{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:24px}
@media(max-width:820px){.grid{grid-template-columns:minmax(0,1fr)}}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:20px}
.tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}.tabs button{font:inherit;border:1px solid var(--line);background:none;color:var(--ink);border-radius:99px;padding:6px 14px;cursor:pointer;min-height:40px}
.tabs button[aria-pressed=true]{background:var(--acc);border-color:var(--acc);color:#fff}
.row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;padding:10px 0;border-top:1px solid var(--line)}
.row b{font-weight:600}.amt{font-variant-numeric:tabular-nums;font-weight:700;text-align:right;white-space:nowrap}
.bar{grid-column:1/-1;height:6px;border-radius:3px;background:var(--line);overflow:hidden}.bar i{display:block;height:100%;background:var(--acc)}
.hot .bar i{background:var(--hot)}.meta{grid-column:1/-1;color:var(--mut);font-size:13px}
label{display:block;font-size:14px;margin:12px 0 4px;color:var(--mut)}input,select{font:inherit;font-size:16px;width:100%;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink)}
.checks{display:flex;gap:14px;flex-wrap:wrap}.checks label{display:flex;gap:6px;align-items:center;margin:4px 0;color:var(--ink)}.checks input{width:auto}
.pick{max-height:220px;overflow:auto;border:1px solid var(--line);border-radius:10px;padding:6px 10px;margin-top:6px}.pick label{display:flex;gap:8px;align-items:center;margin:4px 0;color:var(--ink)}.pick input{width:auto}
button.go{font:inherit;font-weight:600;margin-top:16px;width:100%;min-height:46px;border:0;border-radius:10px;background:var(--acc);color:#fff;cursor:pointer}
.tg{display:flex;align-items:center;gap:10px;justify-content:center;min-height:46px;border-radius:10px;background:#229ed9;color:#fff;text-decoration:none;font-weight:600;margin-top:8px}
.small{font-size:13px;color:var(--mut)}.hp{position:absolute;left:-9999px}
code{background:var(--bg);padding:1px 5px;border-radius:5px}`;

export function renderPage(areas: AreaStatus[], env: PageEnv): string {
  const rows = areas
    .map((a) => ({ ...a, best: Math.max(a.snow48, a.snowToday ?? 0) }))
    .sort((x, y) => y.snow48 - x.snow48);
  const max = Math.max(20, ...rows.map((r) => r.snow72));
  const list = rows.map((a) => {
    const meta: string[] = [a.kind === "region" ? "Topptur · Varsom-region" : "Alpinanlegg"];
    if (a.altitude !== null) meta.push(`ca. ${Math.round(a.altitude)} moh.`);
    if (a.tempMin !== null) meta.push(`ned mot ${Math.round(a.tempMin)} °C`);
    if (a.kind === "resort" && a.snowToday) meta.push(`anlegget melder ${a.snowToday} cm i dag`);
    if (a.powderAlarm) meta.push("❄️ pudderalarm fra anlegget");
    return `<div class="row${a.snow48 >= 20 ? " hot" : ""}" data-kind="${a.kind}">
<b><a href="${esc(a.url)}">${esc(a.name)}</a></b><span class="amt">${Math.round(a.snow48)} cm</span>
<div class="bar"><i style="width:${Math.min(100, (a.snow48 / max) * 100)}%"></i></div>
<div class="meta">${esc(meta.join(" · "))} · 24 t: ${Math.round(a.snow24)} · 72 t: ${Math.round(a.snow72)} cm</div></div>`;
  }).join("");
  const pick = (k: string) => areas.filter((a) => a.kind === k).sort((a, b) => a.name.localeCompare(b.name, "nb"))
    .map((a) => `<label><input type="checkbox" name="areas" value="${esc(a.id)}"> ${esc(a.name)}</label>`).join("");

  return `<!DOCTYPE html><html lang="nb"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Pudderalarm</title><style>${CSS}</style></head><body><div class="wrap">
<h1>Pudderalarm</h1>
<p class="lead">Hvor i Norge kommer det nysnø? Beregnet fra METs prognoser for Varsoms toppturregioner og norske alpinanlegg, pluss snøen anleggene selv melder på Fnugg. Få varsel på e-post eller Telegram når det passerer terskelen din.</p>
<div class="grid">
<section class="card"><h2>Mest nysnø neste 48 timer</h2>
<div class="tabs" role="group" aria-label="Filter">
<button type="button" data-f="all" aria-pressed="true">Alle</button><button type="button" data-f="region" aria-pressed="false">Topptur</button><button type="button" data-f="resort" aria-pressed="false">Alpint</button></div>
<div id="list">${list || '<p class="small">Ingen data ennå. Første prognoser kommer i løpet av noen timer.</p>'}</div>
<p class="small">Tallene er anslag: nedbør regnes som snø ved +0,5 °C eller kaldere. For regioner vises høyeste verdi blant punktene i regionen. Sjekk alltid skredvarselet på <a href="https://www.varsom.no">varsom.no</a>.</p>
</section>
<section class="card"><h2>Få varsel</h2>
<a class="tg" href="https://t.me/${esc(env.TELEGRAM_BOT)}">Start på Telegram</a>
<p class="small">I Telegram: <code>/abonner alle 20</code> for hele Norge, eller <code>/abonner lyngen, hemsedal 25</code>.</p>
<form method="post" action="/api/subscribe">
<label for="email">Eller på e-post</label><input id="email" name="email" type="email" autocomplete="email" required placeholder="navn@example.com">
<input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
<label>Type</label><div class="checks"><label><input type="checkbox" name="kinds" value="region" checked> Topptur</label><label><input type="checkbox" name="kinds" value="resort" checked> Alpint</label></div>
<label for="th">Terskel</label><select id="th" name="threshold"><option>10</option><option>15</option><option selected>20</option><option>30</option><option>40</option><option>50</option></select>
<label for="hz">Prognose for de neste</label><select id="hz" name="horizon"><option value="24">24 timer</option><option value="48" selected>48 timer</option><option value="72">72 timer</option></select>
<div class="checks"><label><input type="checkbox" name="observed" checked> Også når anlegg selv melder pudderalarm</label></div>
<label>Områder (ingen valgt = hele Norge)</label><input id="q" type="search" placeholder="Søk, f.eks. Lyngen">
<div class="pick" id="pick"><b class="small">Topptur</b>${pick("region")}<b class="small">Alpint</b>${pick("resort")}</div>
<button class="go">Meld meg på</button>
<p class="small">Du får en e-post med bekreftelseslenke. Hver e-post har en avmeldingslenke.</p>
</form></section></div></div>
<script>{
const b=[...document.querySelectorAll('.tabs button')];
b.forEach(x=>x.addEventListener('click',()=>{b.forEach(y=>y.setAttribute('aria-pressed',y===x));const f=x.dataset.f;
document.querySelectorAll('#list .row').forEach(r=>r.hidden=f!=='all'&&r.dataset.kind!==f)}));
const q=document.getElementById('q');q.addEventListener('input',()=>{const v=q.value.toLowerCase();
document.querySelectorAll('#pick label').forEach(l=>l.hidden=!!v&&!l.textContent.toLowerCase().includes(v))});
}</script></body></html>`;
}

export function renderMessage(msg: string, env: PageEnv, allowHtml = false): string {
  return `<!DOCTYPE html><html lang="nb"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Pudderalarm</title><style>${CSS}</style></head><body><div class="wrap"><div class="card" style="max-width:520px">
<h2>Pudderalarm</h2><p>${allowHtml ? msg : esc(msg)}</p><p><a href="${esc(env.SITE_URL)}/">Til forsiden</a></p></div></div></body></html>`;
}
