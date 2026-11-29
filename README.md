# Lokalt i Oslo

Statisk side med gode lokale steder i Oslo, sortert i kategorier (butikker, vinbarer, …).
Ingen byggesteg – alt innhold ligger i JSON-filer.

```
site/
  index.html              forside med alle kategorier
  butikker/index.html     kategoriside (lik mal for alle kategorier)
  vinbarer/index.html       (kategorien heter «Vin»)
  restauranter/index.html
  aktiviteter/index.html
  konserter/index.html      samleside: alle konserter fra steder med "cat": "Konserter", filtrerbar på sjanger og scene
  assets/style.css        felles utseende
  assets/app.js           felles logikk: meny, gaterad, kort, søk, filter
  data/kategorier.json    liste over kategorier (styrer meny og forside)
  data/butikker.json      stedene i hver kategori
  data/vinbarer.json
  data/restauranter.json
  data/aktiviteter.json
```

## Legge til et sted
Legg til et objekt i `site/data/<kategori>.json`:

```json
{
  "id": "unik-id",                 // brukes som anker: /vinbarer/#unik-id
  "name": "Navn",
  "sign": "Kort navn",             // valgfritt, tekst på skiltet hvis navnet er langt
  "kind": "Vinbar",
  "cat": "Mat",                    // gruppe; må være en av kategoriens "groups" hvis den har det
                                   // (butikker: Mat | Klær | Annet), ellers fritt og gir filterknapper
  "area": "Grünerløkka",
  "awning": ["#7a1f3d", "#ffffff", "#7a1f3d"],
  "wall": "#f3e4e8",
  "motif": "wine",                 // deli | roses | cheese | fish | wine | barber | clothes | dining | pub | stage | sauna | blank
  "desc": "Beskrivelse.",
  "labels": ["Nettbutikk", "Levering"], // merker: klikkbare, brukes til filtrering (alle valgte må passe)
  "tags": ["Stikkord"],            // utvalg: beskrivende stikkord, vises på kortet og er søkbare
  "address": "Gate 1, 0000 Oslo",
  "hours": "Tir–lør 16–01",
  "phone": "00 00 00 00",
  "email": "post@eksempel.no",
  "web": "https://eksempel.no/",
  "webLabel": "eksempel.no",
  "booking": "https://…",          // valgfritt, gir bestillingsknapp
  "bookingLabel": "Bestill time",  // valgfritt, standard er «Bestill bord»
  "extra": "Praktisk info.",       // valgfritt
  "note": "Forbehold om kilder.",  // valgfritt
  "events": [                      // valgfritt: kommende arrangementer, de 6 neste vises
    {"date": "2026-12-05", "time": "20:00", "title": "Artist", "place": "Scene", "url": "https://…",
     "genres": ["Jazz"]}           // valgfritt: bare når kilden eller tittelen sier det tydelig
  ],
  "eventsMore": {"text": "Hele programmet", "url": "https://…"},
  "eventsNote": "Kilde for listen.",
  "eventsUpdated": "2026-11-28"
}
```
Felt som mangler blir bare utelatt på kortet.

### Merker
`labels` er stedets merker. De vises som filterknapper over listen med antall treff, og kan også
klikkes på kortene. Velger du flere merker, vises bare steder som har alle.
Hold listen kort – bruk bare disse:

- Butikker: Sjømat, Ost, Spekemat, Italiensk, Nettbutikk, Levering, Catering, Åpent søndag
- Vin: Mat, Bordbestilling, Arrangementer, Naturvin, Champagne, Åpent søndag
- Restauranter: Bordbestilling, Private selskaper, Åpent søndag
- Aktiviteter: Storskjerm, Quiz, Åpent søndag
- Bilde: valgfritt `photo: {src, alt, caption}`, filen legges i `site/img/`
- Ski: Lysløype, Kollektiv, Parkering, Skiutleie, Kunstsnø (motiv `slope` for alpint, `xc` for langrenn; `booking` brukes til status/føremelding)

Farger: merker og sjangre får farge fra `GENRE_COLORS` øverst i `assets/app.js`. Nye verdier uten egen farge får en fast farge fra paletten.

Beskrivende detaljer (merkevarer, retter osv.) hører hjemme i `tags` (utvalg), som er søkbart.

Siden kan også sorteres etter gruppe, navn, område eller antall merker. Valg av gruppe, merker, søk og
sortering huskes i nettleseren per kategori.

## Legge til en kategori
1. Legg den til i `site/data/kategorier.json` (slug, title, nav, lead, item, accent, accentDeep,
   og eventuelt `groups` for faste grupper med egne overskrifter, f.eks. `["Mat","Klær","Annet"]`,
   og `groupLinks` for en lenkeknapp under en gruppeoverskrift, f.eks. Ballkart under Fotball).
2. Lag `site/data/<slug>.json` med `[]`.
3. Kopier `site/vinbarer/` til `site/<slug>/` og endre `data-category` og `<title>` i `index.html`.

## Teste lokalt
Sidene henter JSON med `fetch`, så de må serveres over HTTP:
```bash
cd site && python3 -m http.server 8000
```

## Publisering (Cloudflare Pages)
- Byggekommando: *(tom)*
- Output-mappe: `site`

Hver push til `main` publiseres automatisk.
