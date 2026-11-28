/* Felles skript for alle kategorisider og forsiden.
   Siden sier hva den er med <body data-page="hub"> eller <body data-page="category" data-category="vinbarer">
   og hvor roten ligger med data-root ("." på forsiden, ".." i undermappene). */
{
const body = document.body;
const ROOT = body.dataset.root || ".";
const PAGE = body.dataset.page;
const CAT = body.dataset.category;

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const maps = a => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(a);
const osm = a => "https://www.openstreetmap.org/search?query=" + encodeURIComponent(a);
const getJSON = p => fetch(ROOT + "/data/" + p, {cache: "no-cache"}).then(r => { if (!r.ok) throw new Error(p); return r.json(); });
const safeColor = c => /^#[0-9a-f]{3,8}$/i.test(c || "") ? c : "#1d4f91";

/* ---------- Motiver i utstillingsvinduet ---------- */
const motifs = {
  deli(x, y, w, h) {
    let s = "";
    for (let i = 0; i < 4; i++) { const cx = x + w * (.18 + i * .21);
      s += `<rect x="${cx-7}" y="${y+h*.18}" width="14" height="${h*.36}" rx="7" fill="#b5523b"/><line x1="${cx}" y1="${y}" x2="${cx}" y2="${y+h*.18}" stroke="#6b4a2b" stroke-width="2"/>`; }
    s += `<rect x="${x+w*.08}" y="${y+h*.66}" width="${w*.84}" height="${h*.08}" fill="#8a6a45"/>`;
    s += `<circle cx="${x+w*.28}" cy="${y+h*.6}" r="${h*.08}" fill="#f2c14e"/><circle cx="${x+w*.5}" cy="${y+h*.58}" r="${h*.1}" fill="#f7d978"/>`;
    s += `<rect x="${x+w*.66}" y="${y+h*.44}" width="${w*.08}" height="${h*.22}" rx="3" fill="#4f7a3a"/><rect x="${x+w*.78}" y="${y+h*.48}" width="${w*.08}" height="${h*.18}" rx="3" fill="#2e8b57"/>`;
    return s;
  },
  roses(x, y, w, h) {
    let s = `<path d="M${x+w*.3} ${y+h*.92} L${x+w*.36} ${y+h*.62} L${x+w*.64} ${y+h*.62} L${x+w*.7} ${y+h*.92} Z" fill="#7a8fa6"/>`;
    [[.5,.28],[.36,.36],[.64,.36],[.44,.48],[.58,.5],[.3,.52],[.7,.52]].forEach(([a,b], i) => { const cx = x+w*a, cy = y+h*b;
      s += `<line x1="${cx}" y1="${cy}" x2="${x+w*.5}" y2="${y+h*.64}" stroke="#3f7d4a" stroke-width="2"/>`;
      s += `<circle cx="${cx}" cy="${cy}" r="${h*.075}" fill="${i%3?"#d6336c":"#f06595"}"/><circle cx="${cx}" cy="${cy}" r="${h*.035}" fill="#a61e4d"/>`; });
    return s;
  },
  cheese(x, y, w, h) {
    let s = `<rect x="${x+w*.06}" y="${y+h*.7}" width="${w*.88}" height="${h*.06}" fill="#8a6a45"/>`;
    s += `<rect x="${x+w*.13}" y="${y+h*.58}" width="${w*.34}" height="${h*.12}" fill="#e8b23a"/><ellipse cx="${x+w*.3}" cy="${y+h*.58}" rx="${w*.17}" ry="${h*.06}" fill="#f7d978"/>`;
    s += `<path d="M${x+w*.55} ${y+h*.7} L${x+w*.88} ${y+h*.7} L${x+w*.88} ${y+h*.46} Z" fill="#f7d978"/><circle cx="${x+w*.8}" cy="${y+h*.62}" r="${h*.025}" fill="#e0a526"/><circle cx="${x+w*.72}" cy="${y+h*.66}" r="${h*.018}" fill="#e0a526"/>`;
    s += `<rect x="${x+w*.38}" y="${y+h*.36}" width="${w*.24}" height="${h*.1}" fill="#ece0c2"/><ellipse cx="${x+w*.5}" cy="${y+h*.36}" rx="${w*.12}" ry="${h*.045}" fill="#faf5e8"/>`;
    return s;
  },
  fish(x, y, w, h) {
    let s = `<rect x="${x+w*.06}" y="${y+h*.62}" width="${w*.88}" height="${h*.3}" fill="#cfe3f3"/>`;
    for (let i = 0; i < 14; i++) s += `<circle cx="${x+w*(.1+(i%7)*.13)}" cy="${y+h*(.66+Math.floor(i/7)*.1)}" r="${h*.04}" fill="#fff" opacity=".8"/>`;
    [[.3,.5,"#8aa1b8"],[.66,.48,"#e07a5f"],[.48,.3,"#9fb4c8"]].forEach(([a,b,col]) => { const cx = x+w*a, cy = y+h*b, L = w*.17;
      s += `<ellipse cx="${cx}" cy="${cy}" rx="${L}" ry="${h*.07}" fill="${col}"/><path d="M${cx+L*.9} ${cy} l${L*.45} ${-h*.07} v${h*.14} Z" fill="${col}"/><circle cx="${cx-L*.6}" cy="${cy-h*.015}" r="${h*.015}" fill="#14202e"/>`; });
    return s;
  },
  wine(x, y, w, h) {
    let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#3a2a35" opacity=".85"/>`;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) s += `<circle cx="${x+w*(.14+j*.18)}" cy="${y+h*(.16+i*.16)}" r="${h*.05}" fill="${(i+j)%3?"#5b1a2b":"#2f4a2a"}" stroke="#1d1218"/>`;
    s += `<rect x="${x+w*.06}" y="${y+h*.66}" width="${w*.88}" height="${h*.05}" fill="#a0734d"/>`;
    [[.3,"#9b1b30"],[.62,"#f2d98a"]].forEach(([a,col]) => { const cx = x+w*a, top = y+h*.44;
      s += `<path d="M${cx-w*.07} ${top} Q${cx-w*.07} ${top+h*.14} ${cx} ${top+h*.15} Q${cx+w*.07} ${top+h*.14} ${cx+w*.07} ${top} Z" fill="#fff" opacity=".35" stroke="#fff"/>`;
      s += `<path d="M${cx-w*.06} ${top+h*.06} Q${cx-w*.06} ${top+h*.13} ${cx} ${top+h*.14} Q${cx+w*.06} ${top+h*.13} ${cx+w*.06} ${top+h*.06} Z" fill="${col}"/>`;
      s += `<line x1="${cx}" y1="${top+h*.15}" x2="${cx}" y2="${top+h*.22}" stroke="#fff" stroke-width="2"/>`; });
    s += `<rect x="${x+w*.8}" y="${y+h*.4}" width="${w*.07}" height="${h*.26}" rx="3" fill="#2f4a2a"/><rect x="${x+w*.82}" y="${y+h*.34}" width="${w*.03}" height="${h*.08}" fill="#2f4a2a"/>`;
    return s;
  },
  barber(x, y, w, h) {
    let s = `<rect x="${x+w*.55}" y="${y+h*.1}" width="${w*.36}" height="${h*.42}" rx="4" fill="#cfe3f3" stroke="#8a6a45" stroke-width="3"/>`;
    s += `<rect x="${x+w*.18}" y="${y+h*.5}" width="${w*.3}" height="${h*.12}" rx="6" fill="#7a2e2e"/><rect x="${x+w*.2}" y="${y+h*.24}" width="${w*.26}" height="${h*.28}" rx="8" fill="#8f3a3a"/>`;
    s += `<rect x="${x+w*.31}" y="${y+h*.62}" width="${w*.04}" height="${h*.22}" fill="#9aa5b1"/><rect x="${x+w*.2}" y="${y+h*.84}" width="${w*.26}" height="${h*.05}" rx="3" fill="#9aa5b1"/>`;
    s += `<rect x="${x+w*.06}" y="${y+h*.1}" width="${w*.07}" height="${h*.6}" rx="${w*.035}" fill="#fff" stroke="#14202e"/>`;
    for (let i = 0; i < 5; i++) s += `<path d="M${x+w*.06} ${y+h*(.14+i*.12)} l${w*.07} ${-h*.05} v${h*.05} l${-w*.07} ${h*.05} Z" fill="${i%2?"#1d4f91":"#d6453d"}"/>`;
    return s;
  },
  blank(x, y, w, h) { return `<rect x="${x+w*.2}" y="${y+h*.4}" width="${w*.6}" height="${h*.4}" fill="#9fb4c8" opacity=".4"/>`; }
};

function facade(s, W, H) {
  const [a, b, c] = (s.awning || ["#1d4f91", "#ffffff", "#1d4f91"]).map(safeColor);
  const stripes = 7, sw = W*.84/stripes, ax = W*.08, ay = H*.30;
  let aw = "";
  for (let i = 0; i < stripes; i++) aw += `<path d="M${ax+i*sw} ${ay} h${sw} v${H*.08} q${-sw/2} ${H*.05} ${-sw} 0 Z" fill="${[a,b,c][i%3]}" stroke="rgba(0,0,0,.12)"/>`;
  const wx = W*.14, wy = H*.46, ww = W*.46, wh = H*.38;
  const m = motifs[s.motif] || motifs.blank;
  return `<rect width="${W}" height="${H}" fill="${safeColor(s.wall || "#e3edf7")}"/>
  <rect width="${W}" height="${H*.06}" fill="rgba(0,0,0,.08)"/>
  <rect x="${W*.14}" y="${H*.12}" width="${W*.72}" height="${H*.13}" rx="4" fill="#14202e"/>
  <text x="${W/2}" y="${H*.205}" text-anchor="middle" font-family="Instrument Serif,Georgia,serif" font-size="${H*.085}" fill="#fff">${esc(s.sign || s.name)}</text>
  ${aw}
  <rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" fill="#dfeaf5" stroke="#14202e" stroke-width="3"/>
  ${m(wx, wy, ww, wh)}
  <path d="M${wx} ${wy} l${ww*.35} 0 l${-ww*.35} ${wh*.5} Z" fill="#fff" opacity=".3"/>
  <rect x="${W*.66}" y="${H*.5}" width="${W*.2}" height="${H*.4}" fill="#14202e"/>
  <circle cx="${W*.83}" cy="${H*.71}" r="${H*.012}" fill="#f2c14e"/>
  <rect y="${H*.9}" width="${W}" height="${H*.1}" fill="rgba(0,0,0,.14)"/>`;
}

/* ---------- Meny ---------- */
function drawNav(cats) {
  const nav = document.getElementById("nav");
  if (!nav) return;
  nav.innerHTML = cats.map(c => `<a href="${ROOT}/${encodeURIComponent(c.slug)}/"${c.slug===CAT?' aria-current="page"':''}>${esc(c.nav)}</a>`).join("");
}

/* ---------- Kategoriside ---------- */
function categoryPage(cat, items) {
  document.documentElement.style.setProperty("--accent", safeColor(cat.accent));
  document.documentElement.style.setProperty("--accentDeep", safeColor(cat.accentDeep || cat.accent));
  document.title = cat.title + " i Oslo";
  document.getElementById("title").textContent = cat.title + " i Oslo";
  document.getElementById("lead").textContent = cat.lead;

  const street = document.getElementById("street"),
        grid = document.getElementById("grid"),
        empty = document.getElementById("empty"),
        q = document.getElementById("q"),
        chips = document.getElementById("chips"),
        count = document.getElementById("count");

  const W = 230, H = 260;
  const blank = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><rect width="${W}" height="${H}" fill="var(--line)"/><rect x="34" y="80" width="162" height="140" fill="none" stroke="var(--mut)" stroke-width="2" stroke-dasharray="8 6"/><text x="115" y="156" text-anchor="middle" font-family="Figtree,sans-serif" font-size="15" fill="var(--mut)">Ledig lokale</text></svg>`;
  street.innerHTML = items.map(s => `<svg class="house" role="link" tabindex="0" aria-label="Gå til ${esc(s.name)}" data-id="${esc(s.id)}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${facade(s, W, H)}</svg>`).join("") + blank;

  if (!items.length) {
    document.querySelector(".tools").hidden = true;
    grid.innerHTML = `<div class="empty-state"><h2>Ingen ${esc(cat.title.toLowerCase())} ennå</h2><p>Gatene er klare. Legg til det første stedet i <code>data/${esc(cat.slug)}.json</code>.</p></div>`;
    return;
  }

  /* Faste grupper (f.eks. Mat, Klær, Annet) styres fra kategorier.json; ellers brukes verdiene i "cat". */
  const groups = Array.isArray(cat.groups) && cat.groups.length ? cat.groups : null;
  const cats = ["Alle", ...(groups || new Set(items.map(s => s.cat).filter(Boolean)))];
  const inGroup = g => items.filter(s => s.cat === g);
  const areas = new Set(items.map(s => s.area).filter(Boolean));
  let filter = "Alle";
  const KEY = "lb-filter-" + cat.slug;
  try { const v = localStorage.getItem(KEY); if (v && cats.includes(v)) filter = v; } catch (e) {}

  const drawChips = () => {
    const n = c => c === "Alle" ? items.length : inGroup(c).length;
    chips.innerHTML = (groups || cats.length > 2) ? cats.map(c => `<button class="chip" type="button" aria-pressed="${c===filter}" data-c="${esc(c)}">${esc(c)}${groups ? ` <span class="n">${n(c)}</span>` : ""}</button>`).join("") : "";
  };
  const card = s => `<article class="card" id="${esc(s.id)}">
    <svg class="pic" viewBox="0 0 480 270" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${facade(s, 480, 270)}</svg>
    <div class="body">
      <p class="kind">${esc(s.kind)}${s.area ? " · " + esc(s.area) : ""}</p>
      <h2>${esc(s.name)}</h2>
      <p>${esc(s.desc)}</p>
      ${s.tags && s.tags.length ? `<ul class="tags">${s.tags.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
      <dl>
        ${s.address ? `<dt>Adresse</dt><dd>${esc(s.address)}</dd>` : ""}
        ${s.hours ? `<dt>Åpent</dt><dd>${esc(s.hours)}</dd>` : ""}
        ${s.phone ? `<dt>Telefon</dt><dd>${esc(s.phone)}</dd>` : ""}
        ${s.email ? `<dt>E-post</dt><dd>${esc(s.email)}</dd>` : ""}
      </dl>
      ${s.extra ? `<p class="note">${esc(s.extra)}</p>` : ""}
      ${s.note ? `<p class="note">${esc(s.note)}</p>` : ""}
      <div class="links">
        ${s.address ? `<a href="${esc(maps(s.address))}" target="_blank" rel="noopener">Vis i kart</a>` : ""}
        ${s.booking ? `<a class="alt" href="${esc(s.booking)}" target="_blank" rel="noopener">${esc(s.bookingLabel || "Bestill bord")}</a>` : ""}
        ${s.web ? `<a class="alt" href="${esc(s.web)}" target="_blank" rel="noopener">${esc(s.webLabel || "Nettside")}</a>` : ""}
        ${s.address ? `<a class="alt" href="${esc(osm(s.address))}" target="_blank" rel="noopener">OpenStreetMap</a>` : ""}
      </div>
    </div></article>`;

  const drawCards = () => {
    const t = q.value.trim().toLowerCase();
    const list = items.filter(s => (filter === "Alle" || s.cat === filter) &&
      (!t || [s.name, s.kind, s.area, s.desc, s.address, ...(s.tags || [])].join(" ").toLowerCase().includes(t)));
    if (groups) {
      grid.className = "groups";
      const show = filter === "Alle" ? groups : [filter];
      grid.innerHTML = show.map(g => {
        const part = list.filter(s => s.cat === g);
        if (!part.length && t) return "";
        return `<section class="group" id="gruppe-${esc(g.toLowerCase())}"><h2 class="group-h">${esc(g)} <span class="n">${part.length}</span></h2>
          ${part.length ? `<div class="grid">${part.map(card).join("")}</div>` : `<p class="empty">Ingen ${esc(cat.item)}er her ennå.</p>`}</section>`;
      }).join("");
      const other = list.filter(s => !groups.includes(s.cat));
      if (other.length && filter === "Alle") grid.innerHTML += `<section class="group"><h2 class="group-h">Uten gruppe</h2><div class="grid">${other.map(card).join("")}</div></section>`;
    } else {
      grid.className = "grid";
      grid.innerHTML = list.map(card).join("");
    }
    empty.hidden = list.length > 0 || (groups && !t);
    count.textContent = `${list.length} av ${items.length} ${list.length === 1 ? cat.item : cat.item + "er"} · ${areas.size} ${areas.size === 1 ? "område" : "områder"}`;
  };
  const reset = () => { if (filter !== "Alle" || q.value) { filter = "Alle"; q.value = ""; drawChips(); drawCards(); } };
  const go = id => { const el = document.getElementById(id); if (!el) return;
    el.scrollIntoView({behavior: "smooth", block: "start"}); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); };

  street.addEventListener("click", e => { const h = e.target.closest(".house"); if (h) { reset(); go(h.dataset.id); } });
  street.addEventListener("keydown", e => { const h = e.target.closest(".house"); if (h && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); reset(); go(h.dataset.id); } });
  chips.addEventListener("click", e => { const b = e.target.closest(".chip"); if (!b) return; filter = b.dataset.c;
    try { localStorage.setItem(KEY, filter); } catch (e) {} drawChips(); drawCards(); });
  q.addEventListener("input", drawCards);

  drawChips(); drawCards();
  if (location.hash) setTimeout(() => go(location.hash.slice(1)), 50);
}

/* ---------- Forside ---------- */
async function hubPage(cats) {
  const box = document.getElementById("cats");
  const lists = await Promise.all(cats.map(c => getJSON(c.slug + ".json").catch(() => [])));
  box.innerHTML = cats.map((c, i) => {
    const items = lists[i];
    const W = 480, H = 220, n = Math.max(items.length, 1), w = W / Math.min(n, 4);
    const row = (items.length ? items.slice(0, 4) : [{name: "Ledig", motif: "blank"}])
      .map((s, j) => `<g transform="translate(${j*w} 0) scale(${w/230} ${H/260})">${facade(s, 230, 260)}</g>`).join("");
    return `<a class="cat" href="${ROOT}/${encodeURIComponent(c.slug)}/" style="--accent:${safeColor(c.accent)}">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${row}<rect y="${H-10}" width="${W}" height="10" fill="${safeColor(c.accent)}"/></svg>
      <div class="body"><h2>${esc(c.title)}</h2><p class="kind">${items.length} ${items.length === 1 ? esc(c.item) : esc(c.item) + "er"}</p><p>${esc(c.lead)}</p></div></a>`;
  }).join("");
}

/* ---------- Start ---------- */
getJSON("kategorier.json").then(cats => {
  drawNav(cats);
  if (PAGE === "hub") return hubPage(cats);
  const cat = cats.find(c => c.slug === CAT);
  if (!cat) throw new Error("Ukjent kategori: " + CAT);
  return getJSON(cat.slug + ".json").then(items => categoryPage(cat, items));
}).catch(err => {
  const main = document.querySelector("main .wrap");
  if (main) main.insertAdjacentHTML("afterbegin", `<p class="empty">Klarte ikke å laste innholdet (${esc(err.message)}).</p>`);
});
}
