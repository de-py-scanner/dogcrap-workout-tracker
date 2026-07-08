# Setup: Cloud-Sync (Supabase) + Hosting (Vercel)

Die App läuft ohne Konfiguration im **Lokal-Modus** (Daten nur auf dem Gerät).
Für den gemeinsamen Datenbestand von Chris + Denis braucht es einmalig:

## 1. Supabase-Projekt anlegen (~5 Minuten, kostenlos)

1. Auf https://supabase.com registrieren (z.B. mit GitHub-Login)
2. **New Project** → Name z.B. `dogcrap-tracker`, Region `eu-central-1 (Frankfurt)`, Datenbank-Passwort generieren lassen (wird nicht weiter gebraucht)
3. Warten bis das Projekt bereit ist, dann links **SQL Editor** öffnen und dieses SQL ausführen:

```sql
create table public.workouts (
  id uuid primary key,
  user_id text not null,
  date text,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.workouts enable row level security;

-- Private 2-Personen-App: der anon-Key erlaubt vollen Zugriff auf diese Tabelle.
-- Wer URL + anon-Key kennt, kann die Daten lesen/ändern — für Workout-Daten
-- von zwei Trainingspartnern ein bewusst akzeptierter Kompromiss.
create policy "anon full access"
  on public.workouts
  for all
  to anon
  using (true)
  with check (true);
```

4. Links **Project Settings → API** öffnen und zwei Werte kopieren:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **anon public** API-Key

## 2. Lokal aktivieren

Im Ordner `dogcrap-tracker/` die Datei `.env` anlegen (Vorlage: `.env.example`):

```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

Dann `npm run dev` — im Header erscheint der Sync-Status (grüner Punkt = „Cloud").
Vorhandene lokale Workouts werden beim ersten Start automatisch in die Cloud
hochgeladen (Migration), sofern die Cloud noch leer ist.

## 3. Auf Vercel veröffentlichen (~5 Minuten, kostenlos)

1. Auf https://vercel.com mit dem **GitHub-Account (BechtC)** einloggen
2. **Add New → Project** → das Repo `dogcrap-tracker` importieren
3. Framework wird automatisch als **Vite** erkannt — nichts ändern
4. Unter **Environment Variables** die beiden Werte aus Schritt 1 eintragen:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. **Deploy** klicken → nach ~1 Minute gibt es eine feste URL wie
   `https://dogcrap-tracker.vercel.app`

Jeder Push auf `main` deployt automatisch neu — Updates landen sofort bei beiden.

## 4. Aufs Handy

Siehe [INSTALL.md](./INSTALL.md) — die Anleitung kann direkt an Denis
weitergeschickt werden.

## Wie der Sync funktioniert

- Alle Daten liegen weiterhin lokal (localStorage) → die App reagiert sofort
  und funktioniert auch **offline im Gym**.
- Jede Änderung wird im Hintergrund zu Supabase gepusht; ohne Empfang landet
  sie in einer Warteschlange und wird beim nächsten Online-Gehen nachgeholt.
- Beim App-Start, bei Rückkehr in den Vordergrund und per Tipp auf den
  Sync-Badge im Header wird der gemeinsame Stand aus der Cloud geladen.
- Konflikt-Strategie: Last-Write-Wins pro Workout (unkritisch, da jeder
  normalerweise nur seine eigenen Workouts bearbeitet).
