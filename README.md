# WoBist
Project for the Web Engineering Hackathon in SDE27

https://studfhcampuswienac-my.sharepoint.com/:w:/g/personal/david_rabensteiner_stud_hcw_ac_at/cQq4taelIEQQTqeGdVnXkCiiEgUD-IKSBsTbKkSeKyVm50d56A

## Wo (b)ist? – Ein interaktives, geografisches Multiplayer-Versteckspiel

„Wo (b)ist?“ ist ein interaktives Multiplayer-Spiel, das das klassische Versteckspiel mit geografischen Daten, strategischem Denken und Echtzeit-Multi-User-Funktionalitäten verbindet.

Zu Beginn einer Spielrunde wird ein geografisches Spielgebiet festgelegt. Spieler*innen können über ihre Accounts einer gemeinsamen Lobby beitreten und anschließend das Spiel starten.

### Spielmodi

Das Spiel bietet zwei unterschiedliche Spielmodi:

- **Virtueller Modus:** Die Spieler*innen wählen einen beliebigen Versteckpunkt innerhalb des festgelegten Spielgebiets aus, ohne sich physisch an diesem Ort befinden zu müssen. Andere Verstecke werden durch Standort-Tipps auf der Karte gefunden.
- **Real-Life-Modus:** Die reale Umgebung wird zum Spielfeld. Die Spieler*innen begeben sich zu einem selbst gewählten Ort und speichern ihre GPS-Position als persönliches Versteck. Anschließend können sie diesen Standort wieder verlassen, um andere Verstecke zu suchen. Um ein Versteck einzunehmen, müssen sie sich physisch innerhalb eines festgelegten Radius um den gespeicherten Standort befinden – ähnlich wie bei Pokémon GO.

### Spielablauf

Um die Verstecke der anderen Spieler*innen herauszufinden, können gezielte geografische Fragen gestellt werden. Diese werden mithilfe von APIs und geografischen Daten automatisiert beantwortet. Dabei dienen beispielsweise Haltestellen, Parks, Trinkbrunnen, Sehenswürdigkeiten oder Bezirksgrenzen als geografische Referenzpunkte. Durch die Antworten und die Visualisierung falscher Standort-Tipps auf der Karte können mögliche Verstecke zunehmend eingegrenzt werden.

Alle Spieler*innen verfügen zu Beginn über drei Leben. Bei jedem falschen Standort-Tipp (Guess) wird ein Leben abgezogen. Wird hingegen ein anderes Versteck erfolgreich gefunden, werden die eigenen Leben vollständig wiederhergestellt. Die gefundene Person scheidet aus der aktuellen Spielrunde aus.

Ziel des Spiels ist es, durch strategische Fragen und logisches Ausschlussverfahren andere Verstecke aufzuspüren und als letzte unentdeckte Person im Spiel zu verbleiben.

### Dashboard & Leaderboard

Zusätzlich gibt es ein spielübergreifendes Dashboard mit einem Punktesystem. Für jedes erfolgreich gefundene Versteck erhalten die Spieler*innen Punkte, die über mehrere Spielrunden hinweg gesammelt und im persönlichen Account gespeichert werden. Über ein globales Leaderboard können sie ihre Punktestände und bisherigen Erfolge miteinander vergleichen. Dadurch entsteht auch über einzelne Spielrunden hinaus ein langfristiger Wettbewerb.

## Techstack

MonoRepo

Alles in **TypeScript**.

### Frontend

React mit Vite

Libs:

- **MapLibre GL JS** – interaktive Kartendarstellung
- **basemap.at / OpenFreeMap** – Kartendaten

### Backend

Node.js mit Express, Socket.IO und SQLite (`node:sqlite`)

### Geodaten

Die Spielkarte zeigt Wien in einer isometrischen Vollbildansicht. Gebäude
werden aus OpenFreeMap-Grundrissen mit verfügbaren Höhen als einfache
3D-Volumen dargestellt. Gespielt wird nur in Wien: Alles außerhalb der
Stadtgrenze ist grau überdeckt, die Karte lässt sich nicht weit darüber
hinaus verschieben, und Verstecke, Positionen und Tipps gehen nur innerhalb.

#### Stadtgrenze

Die Grenze kommt von Open Data Wien (Landesgrenze Wien, CC BY 4.0, Quellenangabe auf der Karte) und liegt vereinfacht (ca. 15 m Toleranz, rund 600 Punkte) in `shared/data/wien-grenze.json`. Das Frontend zeichnet damit die Maske, das Backend lehnt Verstecke, Positionen und Tipps außerhalb ab. Neu erzeugen:

```bash
node frontend/scripts/vienna-boundary.mjs   # optional: Toleranz in Metern, Standard 15
```

Geodaten mit Overpass: https://overpass-turbo.eu/

Die Query liegt in `data/overpass/wien-pois.overpassql` und lädt benannte Sehenswürdigkeiten, historische Orte, Gastronomie und Schulen in Wien:

```
[out:json][timeout:180];
area["ISO3166-2"="AT-9"]["boundary"="administrative"]->.wien;
(
  // Sehenswürdigkeiten
  nwr["tourism"~"^(attraction|museum|viewpoint)$"]["name"](area.wien);

  // Historische Orte
  nwr["historic"~"^(monument|castle|palace|ruins|archaeological_site)$"]["name"](area.wien);

  // Gastronomie
  nwr["amenity"~"^(restaurant|fast_food|cafe|bar|pub|biergarten|food_court|ice_cream)$"]["name"](area.wien);

  // Schulen
  nwr["amenity"="school"]["name"](area.wien);
);
out center;
```

Die Daten aus Overpass landen in der Tabelle `pois`:

1. `npm run fetch:pois -w backend` fragt die Overpass-API ab und schreibt das Ergebnis nach `database/seeds/osm-pois.json`.
2. Die Datei committen.
3. Das Backend lädt sie beim nächsten Start automatisch (nur wenn sich die Datei geändert hat, siehe `database/README.md`).

## Projektstruktur

```
WoBist/
├── frontend/            React + Vite + MapLibre GL JS
│   ├── src/
│   │   ├── components/  Ansichten (LobbyList, JoinLobby, WaitingRoom, GameScreen, RoundResult)
│   │   ├── questions/   Oberfläche pro Fragentyp (Formular, Antworttext, Karte)
│   │   └── lib/         Hilfsmodule (z. B. Socket.IO-Client)
│   └── nginx.conf       Webserver + Proxy zum Backend (Deployment)
├── backend/             Node.js + Express + Socket.IO
│   ├── src/
│   │   ├── routes/      REST-Endpunkte unter /api
│   │   ├── socket/      Echtzeit-Events, eine Datei pro Bereich (Lobby, Spiel, Fragen)
│   │   ├── lobby/       Lobbies, Phasen, Verstecke, Tipps (vorerst im Arbeitsspeicher)
│   │   ├── game/        Spiel-Ereignisse für Punkte, Statistik usw.
│   │   ├── questions/   ein Handler pro Fragentyp
│   │   └── geodata/     Lesezugriff auf Bezirke, Parks, Haltestellen, POIs
│   └── test/            Tests mit node:test
├── shared/              Typen, die Frontend und Backend teilen (Socket-Events, Fragen)
├── database/            SQLite
│   ├── migrations/      SQL-Schema (läuft beim Backend-Start)
│   └── seeds/           Test- und Geodaten-Importe
├── data/
│   ├── overpass/        Overpass-Queries
│   └── raw/             heruntergeladene Rohdaten (nicht im Git)
├── docs/agents/         Aufgabenverteilung für parallel arbeitende Agents
├── sessions/            Protokolle der Arbeitssessions (Verlauf, Entscheidungen)
└── docker-compose.yml   Deployment (Frontend + Backend)
```

## Entwicklung

Voraussetzung: Node.js ≥ 24

```bash
npm install          # installiert Frontend und Backend (npm Workspaces)
npm run dev          # startet Backend (:3000) und Frontend (:5173)
npm run typecheck    # TypeScript-Prüfung für beide Workspaces
npm test             # Backend-Tests (Spiellogik, Fragen, Geodaten, Socket-Ebene)
```

Hinweise für Claude Code und andere Agents (Regeln, Erweiterungspunkte) stehen in `CLAUDE.md`.

Das Backend legt die SQLite-Datei `database/wobist.db` beim ersten Start an und führt die Migrationen aus. Das Frontend leitet `/api` und `/socket.io` an das Backend weiter. Der Status ist unter http://localhost:5173/api/health abrufbar.

Das Backend läuft ohne Build-Schritt: Node führt die `.ts`-Dateien direkt aus und entfernt dabei nur die Typen. Deshalb gilt im Backend:

- Relative Imports mit Endung schreiben (`./db.ts`).
- Keine TypeScript-Features, die Code erzeugen (`enum`, `namespace`, Constructor-Parameter-Properties). `tsc` meldet diese Fehler.

Optional kann `backend/.env` angelegt werden; ohne Datei gelten diese Defaults:

```
PORT=3000
CORS_ORIGIN=http://localhost:5173
DATABASE_PATH=database/wobist.db
GUESS_RADIUS_METERS=100
RECONNECT_GRACE_SECONDS=120
```

## Deployment

```bash
npm run docker:up    # baut und startet Frontend + Backend
npm run docker:down  # stoppt alles
```

Die App ist danach unter http://localhost:8080 erreichbar. nginx liefert das Frontend aus und leitet `/api` und `/socket.io` an das Backend weiter. Die SQLite-Datenbank liegt im Docker-Volume `db-data` und bleibt bei Neustarts erhalten.

## Fragentypen

| Datenquelle                | Datensatz                                   | Frage                                                                    | Art     | MVP |
| -------------------------- | ------------------------------------------- | ------------------------------------------------------------------------ | ------- | --- |
| Open Data Wien             | Bezirksgrenzen                              | Ist ein Versteck im Bezirk X?                                            | absolut | ★   |
| Open Data Wien             | Bezirksgrenzen                              | Liegt ein Versteck im selben Bezirk wie meins?                           | relativ | ★   |
| Open Data Wien             | Parkanlagen                                 | Ist ein nächster Park eines Verstecks derselbe wie meiner?               | relativ | ★   |
| Open Data Wien             | Parkanlagen                                 | Liegt ein Versteck in einem Park?                                        | absolut |     |
| Open Data Wien             | Spielplätze, Hundezonen, WCs                | Gibt es in 300 m um dein Versteck einen Spielplatz?                      | absolut |     |
| Open Data Wien             | Gewässer                                    | Liegt dein Versteck nördlich der Donau?                                  | absolut |     |
| Open Data Wien             | Baumkataster                                | Stehen in 100 m um dein Versteck mehr als 50 Bäume?                      | absolut |     |
| Wiener Linien              | Haltestellen                                | Liegt in 200 m um dich die Station X?                                    | absolut | ★   |
| Mobilitätsdaten Österreich | GTFS-Fahrpläne                              | Liegt in 500 m um dich eine S-Bahn-/ÖBB-Station?                         | absolut |     |
| OpenStreetMap              | Kirchen, Supermärkte, Museen, Würstelstände | Ist im Umkreis von X Metern die Kirche/Supermarkt/Museum/Würstelstand X? | absolut |     |
| – (nur Koordinaten)        | –                                           | Bist du innerhalb von 500 m / 1 / 2 / 5 km von mir? (Radar)              | relativ | ★   |
| – (nur Koordinaten)        | –                                           | Ist dein Versteck näher an Punkt A oder B? (Thermometer)                 | absolut | ★   |
