# Session 2026-12-11 – README und Grundgerüst

Philipp Huber mit Claude Code (Claude Opus 5.5). Zusammenfassung der Unterhaltung, damit andere im Team und ihre Agents den Stand und die Entscheidungen nachvollziehen können.

## Verlauf

### 1. Projektbeschreibung ins README

> Kannst du in das Readme den obigen text einfügen

Eingefügt wurde die Projektbeschreibung (Spielidee, Spielmodi, Spielablauf, Dashboard, Techstack, Overpass-Query, Fragentypen-Tabelle). Sie steht jetzt im `README.md`.

- Bei der Overpass-Query fehlten nach dem Einfügen die Klammern. Sie wurden im Overpass-Format ergänzt (`nwr["tourism"~"..."](area.wien);`), aber noch nicht auf overpass-turbo.eu getestet.
- Der Satz „Die Daten aus Overpass müssen …“ war im Original unvollständig und ist es weiterhin.
- Danach hat Philipp Maputnik und Three.js aus dem Techstack im README gestrichen.

### 2. Erstes Grundgerüst

> Kannst du anhand des readmes da initiale grundgerüst erstellen. Frontend backend im repo und npm init und so weiter. Ordern für die Datenbank, usw

Angelegt wurden ein Monorepo mit npm Workspaces (`frontend/`, `backend/`), `database/` und `data/`. Die erste Version nutzte JavaScript und PostgreSQL/PostGIS. Beides wurde im nächsten Schritt ersetzt.

### 3. SQLite, TypeScript, Docker Compose

> was meinst du mit pg für die datenbank, wir wollen nämlich sqlite verwenden.
> Und für das Deployment bitte alles in einem docker compose.
> Bitte typescript verwenden

- `pg` war der PostgreSQL-Treiber für Node. Er ist entfernt.
- Umgestellt auf SQLite, TypeScript und eine gemeinsame `docker-compose.yml`.

## Entscheidungen

| Thema | Entscheidung | Grund |
|---|---|---|
| Repo-Struktur | npm Workspaces `frontend` und `backend`, dazu `database/` und `data/` | ein `npm install`, ein `npm run dev` für alles |
| Datenbank | SQLite über das in Node eingebaute `node:sqlite` | Vorgabe des Teams; kein nativer Treiber nötig |
| Geodaten in der DB | Punkte als `lat`/`lng`, Flächen als GeoJSON-Text | SQLite hat keine Geo-Typen |
| Geo-Berechnungen | im Backend in TypeScript (z. B. Turf.js, noch nicht installiert) | SQLite kann kein „Punkt in Polygon“ und keine Distanzen |
| Migrationen | Backend führt beim Start neue Dateien aus `database/migrations/` aus und merkt sie in `schema_migrations` | kein extra Tool nötig |
| Sprache | TypeScript in Frontend und Backend | Vorgabe des Teams |
| Backend-Ausführung | Node ≥ 24 führt `.ts` direkt aus, `tsc` prüft nur Typen | kein Build-Schritt |
| Frontend | React 19, Vite 8, MapLibre GL 6 mit OpenFreeMap-Stil „liberty“ | laut README |
| Echtzeit | Socket.IO | Multiplayer-Lobby und Spielverlauf |
| Deployment | `docker-compose.yml` mit `backend` (Node, SQLite im Volume `db-data`) und `frontend` (nginx, Proxy für `/api` und `/socket.io`), Port 8080 | Vorgabe: alles in einem Docker Compose |

## Regeln für den Code

- **Backend-Imports mit Endung:** relative Imports als `./db.ts` schreiben.
- **Nur entfernbare TypeScript-Syntax im Backend:** kein `enum`, kein `namespace`, keine Constructor-Parameter-Properties. Node kann solchen Code nicht direkt ausführen; `tsc` (`erasableSyntaxOnly`) meldet ihn.
- **MapLibre 6 hat keinen Default-Export:** `import { Map as MapLibreMap } from 'maplibre-gl'`, nicht `import maplibregl from 'maplibre-gl'`.
- **MapLibre-Worker-URL setzen:** MapLibre 6 lädt seinen Web Worker als eigene Datei neben `maplibre-gl.mjs`. Unter Vite existiert die Datei dort nicht, die Karte bleibt grau. Deshalb in `GameMap.tsx` `setWorkerUrl()` mit `maplibre-gl/dist/maplibre-gl-worker.mjs?url` aufrufen (am 2026-12-12 nachgezogen).
- **Schema-Änderungen** als neue Migration (`002_….sql`), bestehende Dateien nicht ändern.

## Stand

Geprüft: `npm run typecheck` und `npm run build` laufen ohne Fehler. Das Backend startet, legt `database/wobist.db` an, führt die Migration einmal aus und `/api/health` liefert `200 {"status":"ok","db":"ok"}`.

Vorhanden ist erst das Gerüst: ein Health-Endpunkt, ein Socket-Event `lobby:join`, eine Karte von Wien im Frontend und das Datenbankschema. Spiel-Logik, Accounts und Fragen fehlen noch.

## Offene Punkte

- **Docker ungetestet:** Auf dem Rechner war kein Docker installiert. `npm run docker:up` muss noch jemand ausprobieren.
- **`backend/.env.example` fehlt:** Die Permission-Settings des Agents sperren `.env`-Dateien. Die Variablen stehen im README, ohne `.env` gelten Defaults.
- **Overpass-Query** auf overpass-turbo.eu testen und den Satz „Die Daten aus Overpass müssen …“ im README fertigschreiben.
- **Geodaten-Import:** Bezirke, Parks, Haltestellen und POIs in die Tabellen laden (`database/seeds/`).
- **`fsevents`:** npm hat das Installationsskript nicht freigegeben. Es ist optional und nur für die Dateiüberwachung unter macOS. Freigeben mit `npm approve-scripts fsevents`.
