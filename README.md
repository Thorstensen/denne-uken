# Denne uken – middager

En Cloudflare Worker som viser dagens middag med bilde. Trykk på en rett for å se hva som er handlet inn til den og få lenken til hele oppskriften hos Oda. I en nedtrekksliste ligger alle tidligere uker.

```
Onsdag 12:00   Ukehandling (planlagt oppgave) fyller handlekurven for neste uke
               og sender oppskriftene  ──►  POST /api/meny  ──►  KV, lagret som «kommende»
Onsdag         Dere bestiller i Oda
Fredag ettm.   Worker-cron publiserer kommende meny  ──►  siden viser neste uke
               («I kveld» hentes fortsatt fra uken som pågår)
```

Hvorfor lagre i KV og ikke bare spørre Oda? Det er bare handlekurven som vet hvilke oppskrifter varene hører til. Etter bestilling har ordren en flat vareliste. Derfor tar oppgaven vare på ukens valg onsdag, mens de fortsatt ligger i kurven.

Kostnad: gratisnivået til Workers og KV dekker dette godt (100 000 lesinger og 1 000 skrivinger per dag).

## Innhold

| Fil | Hva |
| --- | --- |
| `public/index.html` | Siden. Åpner på nyeste publiserte uke, viser «I kveld» fra uken som pågår, og henter på nytt når den åpnes igjen. |
| `public/kjokken.js` | Pikselkjøkkenet: to animerte kokker tegnet på et canvas (står stille hvis «reduser bevegelse» er på) |
| `src/worker.js` | API over KV og servering av siden |
| `wrangler.jsonc` | Worker-oppsett: KV, statiske filer og cron fredag 14:00 UTC (15:00 vintertid, 16:00 sommertid) |
| `eksempel/2026-W50.json` | Uke 50, til å fylle KV første gang |
| `test/worker.test.mjs` | `npm test`: tester API-et uten Cloudflare |

## Sette opp (én gang)

```sh
npm install
npx wrangler login
npx wrangler kv namespace create MENY     # lim inn id-en i wrangler.jsonc
npx wrangler secret put MENY_TOKEN        # lim inn en lang tilfeldig streng, f.eks. fra: openssl rand -hex 32
npx wrangler deploy                       # gir en adresse som https://denne-uken.<konto>.workers.dev
```

Fyll inn denne uken og publiser den med en gang (`?publiser=1`):

```sh
curl -X POST "https://denne-uken.<konto>.workers.dev/api/meny?publiser=1" \
  -H "Authorization: Bearer <MENY_TOKEN>" -H "Content-Type: application/json" \
  --data @eksempel/2026-W50.json
```

Valgfritt:
- **Eget domene:** Workers & Pages → denne-uken → Settings → Domains & Routes.
- **Bare for dere to:** Zero Trust → Access → Applications → legg til adressen og tillat bare deres e-postadresser (gratis opp til 50 brukere). Unnta `/api/meny` slik at oppgaven når fram, eller bruk en Access-tjenestetoken.
- **Automatisk deploy fra GitHub:** Workers & Pages → denne-uken → Settings → Builds → koble til repoet.

Tips: åpne siden i Safari → Del → **Legg til på Hjem-skjerm**, så ligger den som en app.

## API

| Metode | Sti | Auth | Svar |
| --- | --- | --- | --- |
| GET | `/api/uker` | – | `{ "menyer": [{ "uke", "fra", "til", "antall", "oppdatert", "publisert" }] }`, bare publiserte, nyeste først. Med token og `?alle=1` også kommende. |
| GET | `/api/uke/2026-W50` | – | hele menyen for en publisert uke (kommende krever token) |
| POST | `/api/meny` | Bearer | lagrer uken som kommende; `?publiser=1` publiserer med en gang |
| POST | `/api/publiser` | Bearer | publiserer alle kommende uker nå (det samme som fredag-cronen gjør) |
| DELETE | `/api/uke/2026-W50` | Bearer | sletter uken |

Body for `POST /api/meny`:

```json
{
  "oppdatert": "2026-12-10T13:50:00+01:00",
  "middager": [
    {
      "dato": "2026-12-10",
      "tittel": "Rask kylling stroganoff",
      "bilde": "https://images.oda.com/...",
      "oppskrift_url": "https://oda.com/no/recipes/3004-oda-rask-kylling-stroganoff/",
      "oda_id": 3004,
      "tid_min": 15,
      "vanskelighet": "Lett",
      "kilde": "Oda",
      "ingredienser": ["Kyllingfilet, strimlet (450 g)", "Gnocchi (500 g)"]
    }
  ]
}
```

- Uken (`2026-W50`) regnes ut fra første `dato` (ISO-uke). Å sende samme uke på nytt erstatter innholdet; en uke som alt er publisert, forblir publisert.
- `bilde`, `oppskrift_url`, `tid_min` og `vanskelighet` kommer fra Odas oppskriftssøk. Bruk `image_url` uendret: den er signert, så bildet laster ikke hvis parametrene endres.
- Ukjente felt fjernes, og lenker som ikke er `https://` blir avvist.

## Utvikle lokalt

```sh
npm test        # API-tester
npm run dev     # siden og API-et på http://localhost:8787 med lokal KV
npx wrangler dev --test-scheduled   # så: curl "http://localhost:8787/__scheduled?cron=0+14+*+*+FRI"
```
