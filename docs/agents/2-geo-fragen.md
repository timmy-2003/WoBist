# Aufgabe 2: Geo-Fragen

Branch `feature/geo-fragen` · keine Migration · Übersicht: [README.md](README.md)

> Vor dem Start im Team klären: Laut Protokoll vom 2026-12-12 baut ein Kollege schon an POI-Fragen. Dessen Stand hier einbringen statt doppelt bauen.

## Ziel

Die Fragen aus der Tabelle „Fragentypen“ im README, die Geodaten brauchen, sind spielbar: zuerst die mit ★ markierten, dann die übrigen.

## Gehört dir

`shared/questions.ts`, neue Dateien in `backend/src/questions/` und `frontend/src/questions/`, `backend/src/routes/geodata.ts`, Tests `backend/test/questions-*.test.ts`.

## Wie ein Fragentyp entsteht

Siehe `CLAUDE.md` → Erweiterungspunkte. Vorbilder: `radar.ts`/`radar.tsx` (Parameter im Formular) und `thermometer.ts`/`thermometer.tsx` (Punkte auf der Karte über `pickPoints()`). Der Handler bekommt einen `QuestionContext` mit `asker`, `ownHidingSpot` (eigenes Versteck) und `otherHidingSpots` (alle anderen im Spiel, nie leer). Geodaten liest er nur über `backend/src/geodata/index.ts`.

Fragen beziehen sich immer auf **alle** anderen Verstecke im Spiel: „Ist **ein** Versteck …?“ heißt „mindestens eines“.

## Aufgaben

1. **`district`** ★ – „Ist ein Versteck im Bezirk X?“ Auswahl der 23 Bezirke im Formular. Dafür `GET /api/geodata/districts` (Nummer, Name, ohne Geometrie). Antwort: `{ districtNumber, districtName, within }`.
2. **`sameDistrict`** ★ – „Liegt ein Versteck im selben Bezirk wie meins?“ Vergleich mit `findDistrictAt(ownHidingSpot)`. Liegt das eigene Versteck außerhalb Wiens, mit `LobbyError` ablehnen.
3. **`sameNearestPark`** ★ – „Ist der nächste Park eines Verstecks derselbe wie meiner?“ (`findNearestPark`). Die Antwort nennt den eigenen nächsten Park.
4. **`stationNearby`** ★ – „Liegt in 200 m um ein Versteck die Station X?“ Station im Formular suchen und auswählen (`GET /api/geodata/stations?q=`), Station und Radius auf der Karte zeigen.
5. Danach: „in einem Park?“, „Spielplatz/Hundezone/WC in 300 m?“, „Kirche/Supermarkt/Museum/Würstelstand X in N m?“ (`findPoisWithin`). „Nördlich der Donau?“ braucht eine Donau-Linie, dafür mit Aufgabe 1 absprechen.
6. **Karte:** Wo es hilft, die Antwort zeigen (`toMap`): Bezirksfläche hervorheben, Stationskreis. Neue Flächentypen brauchen eine Erweiterung von `MapArea` in `GameMap.tsx` (gehört Aufgabe 4, kleine Ergänzung ist ok, im PR nennen). Polygone statt Kreise erfordern ein neues Feld, z. B. `geometry`.

## Arbeiten ohne echte Daten

Aufgabe 1 importiert die Daten parallel. Bis dahin legen deine Tests eigene kleine Testdaten in der In-Memory-DB an (Vorbild `backend/test/geodata.test.ts`) und rufen `answerQuestion()` auf (Vorbild `backend/test/game.test.ts`). Im Browser testest du nach dem Merge der Bezirke (erster PR von Aufgabe 1).

## Fertig, wenn

- Pro Fragentyp ein Test mit Ja- und Nein-Fall und ein Test für ungültige Eingaben (unbekannter Bezirk, fehlende Station).
- Ohne Geodaten (leere Tabellen) liefern die Fragen eine verständliche Fehlermeldung statt eines Absturzes.
- Im README die Fragentypen-Tabelle um eine Spalte „umgesetzt“ ergänzt.
- `npm run typecheck && npm test && npm run build` grün, Session-Protokoll in `sessions/`.
