# InnoPark

Express app + guide for oppsett for å endrer på regnr på bil for parkering via pportal.cowisys.no

## Setup .env

| Variabler        | Beskrivelse                                                                     |
| ---------------- | ------------------------------------------------------------------------------- |
| `DATABASE_URL`   | Postgres connection string, f.eks. `postgres://user:pass@host:5432/innopark`    |
| `DATABASE_SSL`   | `true` hvis databasen krever SSL (default av)                                   |
| `AES_SECRET_KEY` | Krypterings secret som brukes for å ha litt mer sikkerhet på passord som lagres |

Tabellene (`users`, `requests`) opprettes automatisk ved oppstart (`db/schema.sql`).

## Deploy på Dokploy

**Alternativ A – Compose (app + Postgres i samme tjeneste):**

1. Opprett en ny _Compose_-tjeneste i Dokploy som peker på repoet og denne branchen (`docker-compose.yml`).
2. Under _Environment_, sett:
   - `POSTGRES_PASSWORD` – et sterkt passord
   - `AES_SECRET_KEY` – **samme verdi som i dagens produksjon**
3. Under _Domains_, koble domenet til tjenesten `app` på port `4312`.
4. Deploy.

**Alternativ B – Application + Dokploy-database:** opprett en Postgres-database i Dokploy-prosjektet,
og en _Application_ (Dockerfile) med `DATABASE_URL` satt til den interne connection-stringen og `AES_SECRET_KEY`.

## Migrering fra Supabase (engangs)

Brukerens `id` er API-nøkkelen i snarveiene, så den kopieres uendret. Passordene kopieres kryptert,
derfor må `AES_SECRET_KEY` være lik.

1. Hvis Supabase-prosjektet er pauset: trykk _Restore project_ i Supabase-dashboardet (mulig i 90 dager etter pause).
2. Kjør migreringen mot den nye databasen (lokalt med tunnel/eksponert port, eller i app-containeren via Dokploy-terminalen):

   ```sh
   SUPABASE_PROJECT_URL=https://xxxx.supabase.co \
   SUPABASE_SERVICE_KEY=<service role key> \
   DATABASE_URL=postgres://innopark:<pass>@db:5432/innopark \
   npm run migrate:supabase
   ```

   Scriptet er idempotent – kan kjøres flere ganger uten duplikater.
3. Verifiser: `curl -H "x-secret: <api-nøkkel>" https://<domene>/api/current/` for begge brukerne.
4. Pek DNS / snarveier til ny URL (hvis domenet endres) og slett Supabase-prosjektet når alt virker.

## Følg guide

Kjør opp server og naviger deg til /oppsett og følg guide der.
