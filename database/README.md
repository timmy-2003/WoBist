# Datenbank

SQLite über das in Node eingebaute Modul `node:sqlite`. Die Datenbankdatei liegt lokal unter `database/wobist.db` (nicht im Git), im Docker-Deployment im Volume `db-data`.

- `migrations/` – SQL-Dateien, die das Backend beim Start alphabetisch ausführt. Bereits ausgeführte Dateien merkt es sich in der Tabelle `schema_migrations`. Änderungen daher als neue Datei anlegen (`002_….sql`), bestehende nicht mehr ändern.
- `seeds/` – Datendateien (z. B. `osm-pois.json`), die das Backend beim Start nach den Migrationen lädt. Welche Datei wie geladen wird, steht in `backend/src/seeds/index.ts` (`SEEDS`). Das Backend merkt sich die SHA-256-Prüfsumme jeder Datei in der Tabelle `seed_runs` und lädt eine Datei nur neu, wenn sich ihr Inhalt geändert hat. Fehlt eine Datei, gibt es eine Warnung, das Backend startet trotzdem. Erneutes Laden erzwingen: die Zeile der Datei in `seed_runs` löschen und das Backend neu starten.

Lokale Datenbank neu aufsetzen: Backend stoppen, `database/wobist.db*` löschen, Backend starten.
