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
const GENRE_COLORS = {
  "Rock": "#e0483e", "Pop": "#e4579d", "Jazz": "#3b7ddd", "Blues": "#4a5bd0", "Klassisk": "#b08a3e",
  "Opera": "#9b4fd1", "Ballett": "#d96aa7", "Country": "#d7892a", "Gospel": "#d9a81e", "Metal": "#6b6f7a", "Elektronisk": "#17b0b0",
  "Hiphop": "#ef7d2d", "Humor": "#f2a516", "Indie": "#3fae73", "Folk": "#8a9a2e", "Funk": "#c43f98", "Jul": "#2e8b57", "Ikke oppgitt": "#8a93a3",
  /* merker */
  "Sjømat": "#1f7fb8", "Ost": "#d9a81e", "Spekemat": "#c0392b", "Italiensk": "#2e8b57", "Nettbutikk": "#4a5bd0",
  "Levering": "#139a9a", "Catering": "#d7892a", "Åpent søndag": "#9b4fd1", "Mat": "#d7892a", "Bordbestilling": "#3b7ddd",
  "Arrangementer": "#c43f98", "Naturvin": "#3fae73", "Champagne": "#c9a227", "Private selskaper": "#8a6d3b",
  "Storskjerm": "#2e8b57", "Quiz": "#e4579d",
  "Lysløype": "#d9a81e", "Kollektiv": "#3b7ddd", "Parkering": "#6b6f7a", "Skiutleie": "#d7892a", "Kunstsnø": "#17b0b0"
};
const TAG_PALETTE = ["#3b7ddd", "#e0483e", "#3fae73", "#d7892a", "#9b4fd1", "#17b0b0", "#e4579d", "#b08a3e", "#4a5bd0", "#c43f98"];
const tagColor = t => GENRE_COLORS[t] || TAG_PALETTE[[...String(t)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % TAG_PALETTE.length];
const tc = t => ` style="--tc:${tagColor(t)}"`;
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
  clothes(x, y, w, h) {
    let s = `<line x1="${x+w*.06}" y1="${y+h*.16}" x2="${x+w*.94}" y2="${y+h*.16}" stroke="#6b4a2b" stroke-width="3"/>`;
    [["#c9a27e", .17], ["#5b7c99", .39], ["#d98c8c", .61], ["#3e5c46", .83]].forEach(([col, a], i) => { const cx = x+w*a, top = y+h*.22, bw = w*.17;
      s += `<path d="M${cx} ${y+h*.16} v${h*.04} l${-bw*.45} ${h*.04} h${bw*.9} Z" fill="none" stroke="#6b4a2b" stroke-width="1.5"/>`;
      s += i % 2
        ? `<path d="M${cx-bw*.5} ${top+h*.02} l${bw*.25} ${-h*.02} h${bw*.5} l${bw*.25} ${h*.02} l${-bw*.1} ${h*.5} h${-bw*.8} Z" fill="${col}"/>`
        : `<path d="M${cx-bw*.35} ${top} h${bw*.7} l${bw*.15} ${h*.18} l${-bw*.12} ${h*.02} l${bw*.12} ${h*.36} h${-bw*1.0} l${bw*.12} ${-h*.36} l${-bw*.12} ${-h*.02} Z" fill="${col}"/>`; });
    s += `<rect x="${x+w*.06}" y="${y+h*.86}" width="${w*.88}" height="${h*.05}" fill="#8a6a45"/>`;
    return s;
  },
  dining(x, y, w, h) {
    let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#3b2f2a" opacity=".8"/>`;
    s += `<rect x="${x+w*.62}" y="${y+h*.1}" width="${w*.26}" height="${h*.3}" fill="#c8a04a"/><rect x="${x+w*.64}" y="${y+h*.13}" width="${w*.22}" height="${h*.24}" fill="#6b8f71"/>`;
    s += `<path d="M${x+w*.08} ${y+h*.62} h${w*.84} l${-w*.06} ${h*.08} h${-w*.72} Z" fill="#f7f3ea"/>`;
    s += `<rect x="${x+w*.18}" y="${y+h*.7}" width="${w*.04}" height="${h*.22}" fill="#7a5a3a"/><rect x="${x+w*.78}" y="${y+h*.7}" width="${w*.04}" height="${h*.22}" fill="#7a5a3a"/>`;
    s += `<ellipse cx="${x+w*.32}" cy="${y+h*.61}" rx="${w*.09}" ry="${h*.025}" fill="#fff" stroke="#c9c2b4"/><ellipse cx="${x+w*.62}" cy="${y+h*.61}" rx="${w*.09}" ry="${h*.025}" fill="#fff" stroke="#c9c2b4"/>`;
    s += `<rect x="${x+w*.465}" y="${y+h*.46}" width="${w*.03}" height="${h*.14}" fill="#f7f3ea"/><ellipse cx="${x+w*.48}" cy="${y+h*.43}" rx="${w*.015}" ry="${h*.03}" fill="#f2c14e"/>`;
    s += `<circle cx="${x+w*.48}" cy="${y+h*.43}" r="${h*.09}" fill="#f2c14e" opacity=".18"/>`;
    return s;
  },
  pub(x, y, w, h) {
    let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#3b2a20" opacity=".85"/>`;
    s += `<rect x="${x+w*.2}" y="${y+h*.1}" width="${w*.6}" height="${h*.38}" rx="3" fill="#14202e"/><rect x="${x+w*.23}" y="${y+h*.14}" width="${w*.54}" height="${h*.3}" fill="#3f8f4a"/>`;
    s += `<line x1="${x+w*.5}" y1="${y+h*.14}" x2="${x+w*.5}" y2="${y+h*.44}" stroke="#fff" stroke-width="1"/><circle cx="${x+w*.5}" cy="${y+h*.29}" r="${h*.06}" fill="none" stroke="#fff" stroke-width="1"/>`;
    s += `<circle cx="${x+w*.6}" cy="${y+h*.33}" r="${h*.025}" fill="#fff"/>`;
    s += `<rect x="${x+w*.06}" y="${y+h*.66}" width="${w*.88}" height="${h*.06}" fill="#8a6a45"/>`;
    [.22, .42, .62, .8].forEach(a => { s += `<rect x="${x+w*a-w*.035}" y="${y+h*.52}" width="${w*.07}" height="${h*.14}" rx="2" fill="#f2c14e" opacity=".9"/><rect x="${x+w*a-w*.035}" y="${y+h*.52}" width="${w*.07}" height="${h*.035}" fill="#fff"/>`; });
    return s;
  },
  stage(x, y, w, h) {
    let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#1b1424"/>`;
    s += `<path d="M${x} ${y} h${w*.18} q${-w*.05} ${h*.4} 0 ${h*.7} h${-w*.18} Z" fill="#8f1d2c"/><path d="M${x+w} ${y} h${-w*.18} q${w*.05} ${h*.4} 0 ${h*.7} h${w*.18} Z" fill="#8f1d2c"/>`;
    [[.3, "#f2c14e"], [.5, "#ffffff"], [.7, "#e07a5f"]].forEach(([a, col]) => { s += `<path d="M${x+w*a} ${y} L${x+w*(a-.12)} ${y+h*.72} L${x+w*(a+.12)} ${y+h*.72} Z" fill="${col}" opacity=".18"/>`; });
    s += `<rect x="${x}" y="${y+h*.72}" width="${w}" height="${h*.08}" fill="#5a4636"/>`;
    s += `<circle cx="${x+w*.5}" cy="${y+h*.47}" r="${h*.05}" fill="#14202e"/><rect x="${x+w*.47}" y="${y+h*.52}" width="${w*.06}" height="${h*.2}" rx="3" fill="#14202e"/>`;
    for (let i = 0; i < 9; i++) s += `<circle cx="${x+w*(.08+i*.105)}" cy="${y+h*.9}" r="${h*.055}" fill="#0c0a10"/>`;
    return s;
  },
  sauna(x, y, w, h) {
    let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#bcd6e6"/><rect x="${x}" y="${y+h*.72}" width="${w}" height="${h*.28}" fill="#2f6f95"/>`;
    s += `<path d="M${x+w*.2} ${y+h*.72} v${-h*.32} l${w*.22} ${-h*.16} l${w*.22} ${h*.16} v${h*.32} Z" fill="#8a5a36"/>`;
    for (let i = 1; i < 6; i++) s += `<line x1="${x+w*.2}" y1="${y+h*(.4+i*.055)}" x2="${x+w*.64}" y2="${y+h*(.4+i*.055)}" stroke="#6b4429" stroke-width="1"/>`;
    s += `<rect x="${x+w*.37}" y="${y+h*.52}" width="${w*.1}" height="${h*.2}" fill="#3b2617"/><rect x="${x+w*.52}" y="${y+h*.2}" width="${w*.04}" height="${h*.12}" fill="#555"/>`;
    [[.54, .14], [.58, .06], [.62, -.01]].forEach(([a, b]) => { s += `<circle cx="${x+w*a}" cy="${y+h*Math.max(b, .02)}" r="${h*.04}" fill="#fff" opacity=".7"/>`; });
    s += `<path d="M${x+w*.66} ${y+h*.72} h${w*.3}" stroke="#d9c7a6" stroke-width="4"/>`;
    [.2, .45, .7].forEach(a => { s += `<path d="M${x+w*(a-.06)} ${y+h*.86} q${w*.03} ${-h*.03} ${w*.06} 0 t${w*.06} 0" fill="none" stroke="#fff" stroke-width="1.5" opacity=".6"/>`; });
    return s;
  },
  slope(x, y, w, h) {
    let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#bcd9ec"/>`;
    s += `<path d="M${x} ${y+h*.5} L${x+w*.55} ${y+h*.08} L${x+w} ${y+h*.42} V${y+h} H${x} Z" fill="#ffffff"/>`;
    s += `<path d="M${x+w*.5} ${y+h*.12} Q${x+w*.38} ${y+h*.5} ${x+w*.18} ${y+h} H${x+w*.34} Q${x+w*.48} ${y+h*.55} ${x+w*.56} ${y+h*.13} Z" fill="#e3edf5"/>`;
    s += `<line x1="${x+w*.62}" y1="${y+h*.14}" x2="${x+w*.92}" y2="${y+h*.9}" stroke="#5a6470" stroke-width="1.5"/>`;
    [.3, .55, .8].forEach(a => { const cx = x+w*(.62+.3*a), cy = y+h*(.14+.76*a);
      s += `<line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy+h*.06}" stroke="#5a6470" stroke-width="1.5"/><rect x="${cx-w*.03}" y="${cy+h*.06}" width="${w*.06}" height="${h*.03}" fill="#c0392b"/>`; });
    [[.12,.62],[.06,.72],[.86,.62]].forEach(([a,b]) => { const cx = x+w*a, cy = y+h*b;
      s += `<path d="M${cx} ${cy} l${w*.05} ${h*.16} h${-w*.1} Z" fill="#2f5d3a"/>`; });
    s += `<circle cx="${x+w*.42}" cy="${y+h*.5}" r="${h*.03}" fill="#14202e"/><path d="M${x+w*.42} ${y+h*.53} l${-w*.03} ${h*.08}" stroke="#d7892a" stroke-width="3"/><line x1="${x+w*.34}" y1="${y+h*.63}" x2="${x+w*.44}" y2="${y+h*.6}" stroke="#14202e" stroke-width="2"/>`;
    return s;
  },
  xc(x, y, w, h) {
    let s = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#c9dfee"/><rect x="${x}" y="${y+h*.55}" width="${w}" height="${h*.45}" fill="#ffffff"/>`;
    [[.1,.55,.2],[.24,.55,.26],[.72,.55,.24],[.88,.55,.18]].forEach(([a,b,t]) => { const cx = x+w*a, base = y+h*b;
      s += `<path d="M${cx} ${base-h*t-h*.12} l${w*.07} ${h*t*.55} h${-w*.03} l${w*.05} ${h*t*.45} h${-w*.18} l${w*.05} ${-h*t*.45} h${-w*.03} Z" fill="#2f5d3a"/><rect x="${cx-w*.01}" y="${base-h*.12}" width="${w*.02}" height="${h*.12}" fill="#6b4a2b"/>`; });
    s += `<path d="M${x+w*.36} ${y+h} Q${x+w*.46} ${y+h*.7} ${x+w*.5} ${y+h*.56}" fill="none" stroke="#b9cbd8" stroke-width="2"/><path d="M${x+w*.48} ${y+h} Q${x+w*.54} ${y+h*.7} ${x+w*.54} ${y+h*.56}" fill="none" stroke="#b9cbd8" stroke-width="2"/>`;
    s += `<line x1="${x+w*.62}" y1="${y+h*.2}" x2="${x+w*.62}" y2="${y+h*.7}" stroke="#5a6470" stroke-width="2"/><rect x="${x+w*.58}" y="${y+h*.17}" width="${w*.08}" height="${h*.04}" fill="#5a6470"/><path d="M${x+w*.58} ${y+h*.21} L${x+w*.52} ${y+h*.42} H${x+w*.72} L${x+w*.66} ${y+h*.21} Z" fill="#f2c14e" opacity=".35"/>`;
    s += `<circle cx="${x+w*.47}" cy="${y+h*.66}" r="${h*.03}" fill="#14202e"/><path d="M${x+w*.47} ${y+h*.69} l${w*.02} ${h*.09}" stroke="#c0392b" stroke-width="3"/><line x1="${x+w*.42}" y1="${y+h*.79}" x2="${x+w*.56}" y2="${y+h*.79}" stroke="#14202e" stroke-width="2"/>`;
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
  nav.innerHTML = cats.map(c => `<a href="${ROOT}/${encodeURIComponent(c.slug)}/"${c.slug===CAT?' aria-current="page"':''}>${esc(c.nav)}</a>`).join("")
    + `<a href="${ROOT}/konserter/"${PAGE==="konserter"?' aria-current="page"':''}>Konserter</a>`;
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
  const areas = new Set(items.map(s => s.area).filter(Boolean));
  const labelsOf = s => Array.isArray(s.labels) ? s.labels : [];
  const allLabels = [...new Set(items.flatMap(labelsOf))];
  const sorts = [...(groups ? [["gruppe", "Gruppe"]] : []), ["navn", "Navn A–Å"], ["omrade", "Område"], ["merker", "Flest merker"]];

  /* Verktøylinje: sortering og merkelinje legges inn her så alle kategorisider får dem */
  const tools = document.querySelector(".tools");
  tools.insertAdjacentHTML("beforeend",
    `<label class="sort">Sorter <select id="sort">${sorts.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join("")}</select></label>`);
  tools.insertAdjacentHTML("afterend",
    `<div class="tagbar" id="tagbar" role="group" aria-label="Filtrer på merker"></div><div class="active" id="active" hidden></div>`);
  const sortSel = document.getElementById("sort"), tagbar = document.getElementById("tagbar"), active = document.getElementById("active");

  /* Tilstand, husket per kategori i nettleseren */
  const KEY = "lb-state-" + cat.slug;
  const st = {group: "Alle", tags: [], sort: sorts[0][0], q: ""};
  try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  if (!cats.includes(st.group)) st.group = "Alle";
  st.tags = (st.tags || []).filter(t => allLabels.includes(t));
  if (!sorts.some(([v]) => v === st.sort)) st.sort = sorts[0][0];
  q.value = st.q || ""; sortSel.value = st.sort;
  const save = () => { st.q = q.value; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };

  const text = s => [s.name, s.kind, s.area, s.desc, s.address, ...(s.tags || []), ...labelsOf(s), ...(s.events || []).map(e => e.title)].join(" ").toLowerCase();
  const match = (s, skip) => {
    const t = q.value.trim().toLowerCase();
    if (skip !== "group" && st.group !== "Alle" && s.cat !== st.group) return false;
    if (t && !text(s).includes(t)) return false;
    if (skip !== "tags" && !st.tags.every(tag => labelsOf(s).includes(tag))) return false;
    return true;
  };

  const drawChips = () => {
    const n = c => items.filter(s => match(s, "group") && (c === "Alle" || s.cat === c)).length;
    chips.innerHTML = (groups || cats.length > 2) ? cats.map(c => `<button class="chip" type="button" aria-pressed="${c===st.group}" data-c="${esc(c)}">${esc(c)} <span class="n">${n(c)}</span></button>`).join("") : "";
  };
  const drawTags = () => {
    if (!allLabels.length) { tagbar.hidden = true; return; }
    const base = items.filter(s => match(s, "tags"));
    const n = tag => base.filter(s => st.tags.every(t => labelsOf(s).includes(t)) && labelsOf(s).includes(tag)).length;
    const ordered = [...allLabels].sort((a, b) => (st.tags.includes(b) - st.tags.includes(a)) || (n(b) - n(a)) || a.localeCompare(b, "no"));
    tagbar.innerHTML = `<span class="tb-label">Merker</span>` + ordered.map(tag => {
      const on = st.tags.includes(tag), c = n(tag);
      return `<button class="tag" type="button"${tc(tag)} aria-pressed="${on}" data-t="${esc(tag)}"${!on && !c ? " disabled" : ""}>${esc(tag)} <span class="n">${on ? "✕" : c}</span></button>`;
    }).join("");
    const any = st.tags.length || st.group !== "Alle" || q.value.trim();
    active.hidden = !any;
    active.innerHTML = any ? `Viser ${st.group !== "Alle" ? `<b>${esc(st.group)}</b>` : "alle"}${st.tags.length ? ` med ${st.tags.map(t => `<b>${esc(t)}</b>`).join(" + ")}` : ""}${q.value.trim() ? ` som matcher «${esc(q.value.trim())}»` : ""}. <button type="button" class="linkbtn" id="clear">Nullstill</button>` : "";
  };

  const MONTHS = ["jan", "feb", "mar", "apr", "mai", "jun", "jul", "aug", "sep", "okt", "nov", "des"];
  const DAYS = ["søn", "man", "tir", "ons", "tor", "fre", "lør"];
  const todayISO = (() => { const t = new Date(); return new Date(t.getTime() - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); })();
  const eventsBlock = s => {
    if (!Array.isArray(s.events)) return "";
    const next = s.events.filter(e => /^\d{4}-\d{2}-\d{2}$/.test(e.date) && e.date >= todayISO).sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || ""))).slice(0, 6);
    const row = e => { const [y, m, dd] = e.date.split("-").map(Number), wd = DAYS[new Date(y, m - 1, dd).getDay()];
      const t = `<span class="ev-t">${esc(e.title)}</span>${e.place ? `<span class="ev-p">${esc(e.place)}</span>` : ""}`;
      return `<li><span class="ev-d"><b>${dd}. ${MONTHS[m - 1]}</b> ${wd}${e.time ? " " + esc(e.time) : ""}</span>${e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener">${t}</a>` : `<span>${t}</span>`}</li>`; };
    return `<div class="events"><h3>Neste</h3>${next.length ? `<ul>${next.map(row).join("")}</ul>` : `<p class="note">Ingen kommende arrangementer i listen.</p>`}
      <p class="note">${s.eventsNote ? esc(s.eventsNote) + " " : ""}${s.eventsUpdated ? `Sist hentet ${esc(s.eventsUpdated.split("-").reverse().join("."))}.` : ""}${s.eventsMore ? ` <a href="${esc(s.eventsMore.url)}" target="_blank" rel="noopener">${esc(s.eventsMore.text)} →</a>` : ""}</p></div>`;
  };
  const card = s => `<article class="card" id="${esc(s.id)}">
    <svg class="pic" viewBox="0 0 480 270" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${facade(s, 480, 270)}</svg>
    <div class="body">
      <p class="kind">${esc(s.kind)}${s.area ? " · " + esc(s.area) : ""}</p>
      <h2>${esc(s.name)}</h2>
      ${labelsOf(s).length ? `<div class="labels">${labelsOf(s).map(l => `<button type="button" class="tag sm"${tc(l)} data-t="${esc(l)}" aria-pressed="${st.tags.includes(l)}" title="Vis alle med «${esc(l)}»">${esc(l)}</button>`).join("")}</div>` : ""}
      <p>${esc(s.desc)}</p>
      ${s.photo ? `<figure class="photo"><a href="${esc(ROOT + "/" + s.photo.src)}" target="_blank" rel="noopener"><img src="${esc(ROOT + "/" + s.photo.src)}" alt="${esc(s.photo.alt || "")}" loading="lazy"></a>${s.photo.caption ? `<figcaption>${esc(s.photo.caption)}</figcaption>` : ""}</figure>` : ""}
      ${s.tags && s.tags.length ? `<ul class="tags" aria-label="Utvalg">${s.tags.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
      <dl>
        ${s.address ? `<dt>Adresse</dt><dd>${esc(s.address)}</dd>` : ""}
        ${s.hours ? `<dt>Åpent</dt><dd>${esc(s.hours)}</dd>` : ""}
        ${s.phone ? `<dt>Telefon</dt><dd>${esc(s.phone)}</dd>` : ""}
        ${s.email ? `<dt>E-post</dt><dd>${esc(s.email)}</dd>` : ""}
      </dl>
      ${eventsBlock(s)}
      ${s.extra ? `<p class="note">${esc(s.extra)}</p>` : ""}
      ${s.note ? `<p class="note">${esc(s.note)}</p>` : ""}
      <div class="links">
        ${s.address ? `<a href="${esc(maps(s.address))}" target="_blank" rel="noopener">Vis i kart</a>` : ""}
        ${s.booking ? `<a class="alt" href="${esc(s.booking)}" target="_blank" rel="noopener">${esc(s.bookingLabel || "Bestill bord")}</a>` : ""}
        ${s.web ? `<a class="alt" href="${esc(s.web)}" target="_blank" rel="noopener">${esc(s.webLabel || "Nettside")}</a>` : ""}
        ${s.address ? `<a class="alt" href="${esc(osm(s.address))}" target="_blank" rel="noopener">OpenStreetMap</a>` : ""}
      </div>
    </div></article>`;

  const sorter = {
    navn: (a, b) => a.name.localeCompare(b.name, "no"),
    omrade: (a, b) => (a.area || "~").localeCompare(b.area || "~", "no") || a.name.localeCompare(b.name, "no"),
    merker: (a, b) => labelsOf(b).length - labelsOf(a).length || a.name.localeCompare(b.name, "no"),
    gruppe: null
  };

  const drawCards = () => {
    const list = items.filter(s => match(s));
    if (sorter[st.sort]) list.sort(sorter[st.sort]);
    const filtering = q.value.trim() || st.tags.length;
    if (groups && st.sort === "gruppe") {
      grid.className = "groups";
      const show = st.group === "Alle" ? groups : [st.group];
      grid.innerHTML = show.map(g => {
        const part = list.filter(s => s.cat === g);
        if (!part.length && filtering) return "";
        const gl = cat.groupLinks && cat.groupLinks[g];
        return `<section class="group" id="gruppe-${esc(g.toLowerCase())}"><h2 class="group-h">${esc(g)} <span class="n">${part.length}</span></h2>
          ${gl ? `<p class="group-link"><a href="${esc(gl.url)}" target="_blank" rel="noopener">${esc(gl.text)} →</a></p>` : ""}
          ${part.length ? `<div class="grid">${part.map(card).join("")}</div>` : `<p class="empty">Ingen ${esc(cat.item)}er her ennå.</p>`}</section>`;
      }).join("");
      const other = list.filter(s => !groups.includes(s.cat));
      if (other.length && st.group === "Alle") grid.innerHTML += `<section class="group"><h2 class="group-h">Uten gruppe</h2><div class="grid">${other.map(card).join("")}</div></section>`;
    } else if (st.sort === "omrade") {
      grid.className = "groups";
      const byArea = [...new Set(list.map(s => s.area || "Uten område"))];
      grid.innerHTML = byArea.map(a => { const part = list.filter(s => (s.area || "Uten område") === a);
        return `<section class="group"><h2 class="group-h">${esc(a)} <span class="n">${part.length}</span></h2><div class="grid">${part.map(card).join("")}</div></section>`; }).join("");
    } else {
      grid.className = "grid";
      grid.innerHTML = list.map(card).join("");
    }
    empty.hidden = list.length > 0 || (groups && st.sort === "gruppe" && !filtering);
    count.textContent = `${list.length} av ${items.length} ${items.length === 1 ? cat.item : cat.item + "er"} · ${areas.size} ${areas.size === 1 ? "område" : "områder"}`;
  };
  const drawAll = () => { drawChips(); drawTags(); drawCards(); save(); };
  const toggleTag = t => { st.tags = st.tags.includes(t) ? st.tags.filter(x => x !== t) : [...st.tags, t]; drawAll(); };
  const reset = () => { st.group = "Alle"; st.tags = []; q.value = ""; drawAll(); };
  const go = id => { const el = document.getElementById(id); if (!el) return;
    el.scrollIntoView({behavior: "smooth", block: "start"}); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); };

  street.addEventListener("click", e => { const h = e.target.closest(".house"); if (h) { if (!items.filter(s => match(s)).some(s => s.id === h.dataset.id)) reset(); go(h.dataset.id); } });
  street.addEventListener("keydown", e => { const h = e.target.closest(".house"); if (h && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); h.dispatchEvent(new MouseEvent("click", {bubbles: true})); } });
  chips.addEventListener("click", e => { const b = e.target.closest(".chip"); if (!b) return; st.group = b.dataset.c; drawAll(); });
  tagbar.addEventListener("click", e => { const b = e.target.closest(".tag"); if (b) toggleTag(b.dataset.t); });
  grid.addEventListener("click", e => { const b = e.target.closest(".tag"); if (!b) return; toggleTag(b.dataset.t); tools.scrollIntoView({behavior: "smooth", block: "start"}); });
  active.addEventListener("click", e => { if (e.target.id === "clear") reset(); });
  sortSel.addEventListener("change", () => { st.sort = sortSel.value; drawAll(); });
  q.addEventListener("input", drawAll);

  drawAll();
  if (location.hash) setTimeout(() => { const id = location.hash.slice(1); if (!document.getElementById(id)) reset(); go(id); }, 50);
}

/* ---------- Samleside for konserter ---------- */
function concertsPage(cat, items) {
  const MONTHS = ["januar", "februar", "mars", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "desember"];
  const DAYS = ["søndag", "mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag"];
  const t = new Date(), today = new Date(t.getTime() - t.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const venues = items.filter(v => v.cat === "Konserter" && Array.isArray(v.events));
  const all = venues.flatMap(v => v.events.filter(e => /^\d{4}-\d{2}-\d{2}$/.test(e.date) && e.date >= today)
      .map(e => ({...e, genres: Array.isArray(e.genres) && e.genres.length ? e.genres : ["Ikke oppgitt"], venue: v})))
    .sort((a, b) => (a.date + (a.time || "99")).localeCompare(b.date + (b.time || "99")));
  const NONE = "Ikke oppgitt";
  const genreList = [...new Set(all.flatMap(e => e.genres))].sort((a, b) => (a === NONE) - (b === NONE) || a.localeCompare(b, "no"));
  const q = document.getElementById("q"), gBox = document.getElementById("genres"), vBox = document.getElementById("venues"),
        cal = document.getElementById("cal"), empty = document.getElementById("empty"), count = document.getElementById("count"),
        active = document.getElementById("active");
  const KEY = "lb-konserter";
  const st = {genres: [], venues: [], q: ""};
  try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  st.genres = (st.genres || []).filter(g => genreList.includes(g)); st.venues = (st.venues || []).filter(id => venues.some(v => v.id === id));
  q.value = st.q || "";
  const save = () => { st.q = q.value; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const match = (e, skip) => {
    const s = q.value.trim().toLowerCase();
    if (s && !(e.title + " " + e.venue.name + " " + (e.place || "") + " " + e.genres.join(" ")).toLowerCase().includes(s)) return false;
    if (skip !== "g" && st.genres.length && !e.genres.some(g => st.genres.includes(g))) return false;
    if (skip !== "v" && st.venues.length && !st.venues.includes(e.venue.id)) return false;
    return true;
  };
  const chip = (attr, val, label, on, n, col) => `<button class="tag" type="button"${col ? tc(label) : ""} ${attr}="${esc(val)}" aria-pressed="${on}"${!on && !n ? " disabled" : ""}>${esc(label)} <span class="n">${on ? "✕" : n}</span></button>`;
  const draw = () => {
    gBox.innerHTML = `<span class="tb-label">Sjanger</span>` + genreList.map(g => chip("data-g", g, g, st.genres.includes(g), all.filter(e => match(e, "g") && e.genres.includes(g)).length, true)).join("");
    vBox.innerHTML = `<span class="tb-label">Scene</span>` + venues.map(v => chip("data-v", v.id, v.name, st.venues.includes(v.id), all.filter(e => match(e, "v") && e.venue.id === v.id).length)).join("");
    const list = all.filter(e => match(e));
    const days = [...new Set(list.map(e => e.date))];
    cal.innerHTML = days.map(day => {
      const [y, m, dd] = day.split("-").map(Number), wd = DAYS[new Date(y, m - 1, dd).getDay()];
      const label = day === today ? "I dag" : `${wd[0].toUpperCase() + wd.slice(1)} ${dd}. ${MONTHS[m - 1]}${y !== new Date().getFullYear() ? " " + y : ""}`;
      return `<section class="day"><h2 class="day-h">${esc(label)}</h2><ul>${list.filter(e => e.date === day).map(e => `<li class="gig"${tc(e.genres[0])}>
        <span class="gig-time">${e.time ? esc(e.time) : "–"}</span>
        <span class="gig-main">${e.url ? `<a class="gig-title" href="${esc(e.url)}" target="_blank" rel="noopener">${esc(e.title)}</a>` : `<span class="gig-title">${esc(e.title)}</span>`}
          <span class="gig-venue"><a href="../aktiviteter/#${esc(e.venue.id)}">${esc(e.venue.name)}</a>${e.place && e.place !== e.venue.name ? " · " + esc(e.place) : ""}</span></span>
        <span class="gig-genres">${e.genres.map(g => `<button type="button" class="tag sm${g === NONE ? " none" : ""}"${tc(g)} data-g="${esc(g)}" aria-pressed="${st.genres.includes(g)}">${esc(g)}</button>`).join("")}</span>
      </li>`).join("")}</ul></section>`;
    }).join("");
    empty.hidden = list.length > 0;
    count.textContent = `${list.length} av ${all.length} konserter · ${venues.length} scener`;
    const any = st.genres.length || st.venues.length || q.value.trim();
    active.hidden = !any;
    active.innerHTML = any ? `Viser ${st.genres.length ? st.genres.map(g => `<b>${esc(g)}</b>`).join(" eller ") : "alle sjangre"}${st.venues.length ? " på " + st.venues.map(id => `<b>${esc(venues.find(v => v.id === id).name)}</b>`).join(" eller ") : ""}${q.value.trim() ? ` som matcher «${esc(q.value.trim())}»` : ""}. <button type="button" class="linkbtn" id="clear">Nullstill</button>` : "";
    save();
  };
  const toggle = (arr, v) => arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v];
  document.addEventListener("click", e => {
    const g = e.target.closest("[data-g]"), v = e.target.closest("[data-v]");
    if (g) { st.genres = toggle(st.genres, g.dataset.g); draw(); }
    else if (v) { st.venues = toggle(st.venues, v.dataset.v); draw(); }
    else if (e.target.id === "clear") { st.genres = []; st.venues = []; q.value = ""; draw(); }
  });
  q.addEventListener("input", draw);
  document.getElementById("sources").innerHTML = "Kilder per scene: " + venues.map(v => v.eventsMore ? `<a href="${esc(v.eventsMore.url)}" target="_blank" rel="noopener">${esc(v.name)}</a>${v.eventsUpdated ? ` (hentet ${esc(v.eventsUpdated.split("-").reverse().join("."))})` : ""}` : esc(v.name)).join(", ") + ".";
  draw();
}

/* ---------- Forside ---------- */
async function hubPage(cats) {
  const box = document.getElementById("cats");
  const lists = await Promise.all(cats.map(c => getJSON(c.slug + ".json").catch(() => [])));
  box.innerHTML = cats.map((c, i) => {
    const items = lists[i];
    const W = 480, H = 220, shown = items.length ? items.slice(0, 4) : [{name: "Ledig", motif: "blank"}];
    const k = Math.min((H - 10) / 260, W / shown.length / 230), fw = 230 * k, gap = (W - fw * shown.length) / (shown.length + 1);
    const row = `<rect width="${W}" height="${H}" fill="var(--street)"/>` + shown
      .map((s, j) => `<g transform="translate(${gap + j*(fw+gap)} ${H - 10 - 260*k}) scale(${k})">${facade(s, 230, 260)}</g>`).join("");
    return `<a class="cat" href="${ROOT}/${encodeURIComponent(c.slug)}/" style="--accent:${safeColor(c.accent)}">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${row}<rect y="${H-10}" width="${W}" height="10" fill="${safeColor(c.accent)}"/></svg>
      <div class="body"><h2>${esc(c.title)}</h2><p class="kind">${items.length} ${items.length === 1 ? esc(c.item) : esc(c.item) + "er"}</p><p>${esc(c.lead)}</p></div></a>`;
  }).join("");
}

/* ---------- Start ---------- */
getJSON("kategorier.json").then(cats => {
  drawNav(cats);
  if (PAGE === "hub") return hubPage(cats);
  if (PAGE === "konserter") { const a = cats.find(c => c.slug === "aktiviteter"); return getJSON("aktiviteter.json").then(items => concertsPage(a, items)); }
  const cat = cats.find(c => c.slug === CAT);
  if (!cat) throw new Error("Ukjent kategori: " + CAT);
  return getJSON(cat.slug + ".json").then(items => categoryPage(cat, items));
}).catch(err => {
  const main = document.querySelector("main .wrap");
  if (main) main.insertAdjacentHTML("afterbegin", `<p class="empty">Klarte ikke å laste innholdet (${esc(err.message)}).</p>`);
});
}
