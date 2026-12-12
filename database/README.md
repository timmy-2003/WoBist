# Datenbank

SQLite über das in Node eingebaute Modul `node:sqlite`. Die Datenbankdatei liegt lokal unter `database/wobist.db` (nicht im Git), im Docker-Deployment im Volume `db-data`.

- `migrations/` – SQL-Dateien, die das Backend beim Start alphabetisch ausführt. Bereits ausgeführte Dateien merkt es sich in der Tabelle `schema_migrations`. Änderungen daher als neue Datei anlegen (`002_….sql`), bestehende nicht mehr ändern.
- `seeds/` – Testdaten und Import-Skripte für Geodaten (Bezirke, Parks, Haltestellen, POIs).

Lokale Datenbank neu aufsetzen: Backend stoppen, `database/wobist.db*` löschen, Backend starten.
