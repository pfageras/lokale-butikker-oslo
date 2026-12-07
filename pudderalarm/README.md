# Pudderalarm

Varsler på Telegram og e-post når det er meldt mye nysnø et sted i Norge:

- **Topptur:** Varsoms snøskredregioner (A-regioner) fra NVEs åpne API. For hver region velges inntil fire punkter spredt inne i regionens polygon, og regionen får høyeste verdi blant punktene («mest utsatt»).
- **Alpint:** alpinanleggene på Fnugg, med koordinat og snøen anleggene selv melder (`powder_alarm` og `snow.today`).
- **Prognose:** METs Locationforecast 2.0 for hvert punkt. Nedbør regnes som snø ved +0,5 °C eller kaldere (samme grense som NVEs seNorge-modell). Millimeter vann regnes om til centimeter snø etter temperatur: 0,7 (rundt 0 °C), 1,0 (−1 til −3), 1,2 (−3 til −8) og 1,5 (kaldere). Dette er et anslag, ikke en måling.

Abonnenter velger kanal, områder (eller hele Norge), type (topptur, alpint), terskel i cm, horisont (24/48/72 t) og om anleggenes egne målinger skal gi varsel. Samme område varsles ikke igjen innen 24 timer med mindre prognosen har økt med minst 10 cm.

Det følger med en offentlig side (`/`) som viser hvor det kommer mest snø de neste 48 timene, og har påmelding på e-post (med bekreftelseslenke) og lenke til Telegram-boten.

## Oppsett (én gang)

1. **Les og godta METs vilkår** (<https://docs.api.met.no/doc/TermsOfService>). Vilkårene sier at de skal leses og aksepteres av et menneske før bruk. Legg inn en ekte kontaktadresse i `MET_USER_AGENT`.
2. **Fnugg:** API-et er åpent, men jeg har ikke funnet bruksvilkår. Spør Fnugg om det er greit før du slår på `USE_FNUGG="true"`. Uten Fnugg får du bare toppturregionene.
3. **Telegram:** lag en bot hos @BotFather og noter token og brukernavn.
4. **Resend:** lag konto, verifiser avsenderdomenet og lag en API-nøkkel.
5. **Cloudflare:**
   ```sh
   cd pudderalarm
   npm install
   npx wrangler login
   npx wrangler d1 create pudderalarm      # lim inn database_id i wrangler.toml
   npm run db:init
   npx wrangler secret put TELEGRAM_TOKEN
   npx wrangler secret put TELEGRAM_SECRET # tilfeldig streng, A-Z a-z 0-9 _ -
   npx wrangler secret put RESEND_API_KEY
   npx wrangler secret put ADMIN_KEY       # tilfeldig streng
   ```
   Fyll ut `SITE_URL`, `MET_USER_AGENT`, `EMAIL_FROM` og `TELEGRAM_BOT` i `wrangler.toml`, og kjør `npm run deploy`.
6. **Koble Telegram og hent områdene første gang:**
   ```sh
   curl -X POST -H "authorization: Bearer $ADMIN_KEY" https://<SITE_URL>/admin/webhook
   curl -X POST -H "authorization: Bearer $ADMIN_KEY" https://<SITE_URL>/admin/refresh
   curl -H "authorization: Bearer $ADMIN_KEY" https://<SITE_URL>/admin/stats
   ```

## Drift og grenser

- Cron hvert 10. minutt. Hver kjøring henter `BATCH_SIZE` prognoser, vurderer varsler én gang i timen og sender fra køen (`outbox`).
- **Gratisplanen** til Workers tillater 50 utgående kall og 10 ms CPU per kjøring. Med ca. 200 punkter og `BATCH_SIZE=10` blir hvert punkt oppdatert omtrent hver tredje time. Den daglige oppdateringen av regioner (NVE-svaret er ca. 350 kB) kan bli for tung for 10 ms CPU. Ser du «exceeded CPU» i loggen, eller vil ha ferskere tall, bytt til Workers Paid og sett `BATCH_SIZE` til f.eks. `200` og `SUBREQUEST_BUDGET` til `400`.
- MET-svar caches til `Expires` (minst 30 min) og hentes med `If-Modified-Since`, som vilkårene krever.
- Prognoser eldre enn 6 timer brukes ikke til varsling.

## Telegram-kommandoer

`/abonner alle 20` · `/abonner lyngen, hemsedal 25` · `/omrader [søk]` · `/terskel 25` · `/horisont 24|48|72` · `/type topptur|alpint|begge` · `/malt på|av` · `/topp` · `/status` · `/stopp`

## Utvikling

```sh
npm test            # enhetstester (geometri, snøberegning, kilder, varsler, skjema)
npm run typecheck
cp .dev.vars.example .dev.vars && npm run dev   # lokal Worker med lokal D1
```

Ikke testet mot de ekte tjenestene ennå: API-ene til MET, NVE, Fnugg, Telegram og Resend var ikke tilgjengelige fra byggemiljøet. Formatene er hentet fra dokumentasjonen og fra NVE- og Fnugg-svar lest via nett. Kjør `/admin/refresh` og `/admin/stats` etter første deploy og se at antall områder og punkter er rimelig.
