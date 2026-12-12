# Aufgabe 1: Geodaten-Import

Branch `feature/geodaten` · Migrationsnummer `002` · Übersicht: [README.md](README.md)

## Ziel

Die Tabellen `districts`, `parks`, `stations` und `pois` (siehe `database/migrations/001_init.sql`) sind mit echten Daten für Wien gefüllt. Das gilt lokal nach `npm install && npm run dev` und im Docker-Deployment, **ohne Netzwerkzugriff zur Laufzeit**.

## Gehört dir

`database/seeds/`, `data/`, `backend/src/geodata/`, Migrationen `002_*.sql`.

## Schnittstelle

`backend/src/geodata/index.ts` ist die Schnittstelle zu den Geo-Fragen (Aufgabe 2). Es gibt dort schon einfache, getestete Implementierungen: `findDistrictAt`, `findNearestPark`, `findParkAt`, `findStationsWithin`, `findPoisWithin`, `listStations`, `listPoiCategories`.

- Vorhandene Signaturen **nicht ändern**, nur ergänzen. Aufgabe 2 baut parallel darauf.
- Optimieren ist erlaubt, wenn es nötig wird (z. B. Bounding Box pro Fläche vorberechnen).

## Aufgaben (in dieser Reihenfolge, jeweils eigener Commit)

1. **Pipeline festlegen und im README beschreiben:** Download (Skript, schreibt nach `data/raw/`, nicht im Git), Aufbereitung zu kompakten Dateien in `database/seeds/` (im Git) und Import in die DB.
   - Vorschlag: Das Backend importiert beim Start die Seed-Dateien, wenn die Tabellen leer sind. Dann funktioniert das Docker-Volume ohne extra Schritt. Dazu ein `npm run seed -w backend`, das neu importiert.
   - Koordinaten in WGS84 (EPSG:4326), Flächen als GeoJSON-Text (Polygon oder MultiPolygon, siehe `parseGeometry`).
2. **Bezirke** (Open Data Wien, WFS-Layer der Bezirksgrenzen, z. B. `ogdwien:BEZIRKSGRENZEOGD` mit `srsName=EPSG:4326&outputFormat=json`, Layernamen auf data.wien.gv.at prüfen). 23 Bezirke mit Nummer und Name. **Als ersten kleinen PR mergen**, Aufgabe 2 wartet darauf.
3. **Haltestellen** (Wiener Linien, OGD-Haltestellen oder GTFS). `type` vereinheitlichen: `ubahn`, `tram`, `bus`, `sbahn`. Haltestellen mit mehreren Steigen zu einem Eintrag pro Station zusammenfassen.
4. **Parks** (Open Data Wien, Parkanlagen). Namen übernehmen, Flächen gegebenenfalls vereinfachen, falls die Dateien zu groß werden (Richtwert: Seeds insgesamt unter ca. 10 MB).
5. **POIs** über Overpass (`data/overpass/wien-sehenswuerdigkeiten.overpassql` testen und erweitern: Kirchen, Supermärkte, Museen, Würstelstände) und Open Data Wien (Spielplätze, Hundezonen, WCs). `category` als kurze englische Schlüssel (`church`, `supermarket`, `museum`, `sausage_stand`, `playground`, `dog_zone`, `toilet`). `source` + `external_id` eindeutig.
6. Den unvollständigen Satz „Die Daten aus Overpass müssen …“ im README fertigschreiben.

## Fertig, wenn

- Tests in `backend/test/geodata-real.test.ts` gegen die echten Seeds laufen, z. B.: Stephansdom liegt im 1. Bezirk, Schloss Schönbrunn im 13., die U-Bahn-Station Stephansplatz ist in 200 m um den Stephansdom, der nächste Park zum Stadtpark-Eingang ist der Stadtpark.
- Ein frisches Backend (`database/wobist.db*` gelöscht) importiert beim Start und braucht dafür kein Netzwerk.
- Lizenzen und Quellen der Daten stehen im README (Open Data Wien: CC BY 4.0, OSM: ODbL, Namensnennung).
- `npm run typecheck && npm test && npm run build` grün, Session-Protokoll in `sessions/`.
