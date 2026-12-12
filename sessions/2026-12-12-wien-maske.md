# Session 2026-12-12 – Karte nur Wien

Philipp Huber mit Claude Code (Claude Opus 5.5). Branch `feature/wien-maske`, aufbauend auf dem lokalen Commit „feedback“ (`feature/feedback-ux`, noch nicht auf `main`).

## Verlauf

> Wir würden gerne nur die Karte in Wien selbst verwenden. Kann man die anderen Bereiche der Karte irgendwie ausgrauen oder ausblenden?

Die Stadtgrenze gab es im Projekt noch nicht (Bezirkstabelle leer). Die Sandbox des Agents sperrt `data.wien.gv.at`, daher hat Philipp die Landesgrenze Wien (WFS `ogdwien:LANDESGRENZEOGD`) selbst heruntergeladen.

> Kannst du den grauen Bereich etwas heller machen? Kann man ein Versteck und aktuelle Position außerhalb von Wien setzen? Das sollte auch unterbunden werden.

- Maske heller: `#d9dde1` mit 70 % Deckkraft statt `#5d6670` mit 60 %.
- Ja, das ging bisher. Jetzt lehnt das Backend Versteck, Position und Tipp außerhalb Wiens ab (`requireInVienna` in `lobby/lobbies.ts`, `backend/src/vienna.ts`). Ein abgelehnter Tipp kostet kein Leben. Die Versteck-Vorschau prüft das Frontend sofort (`isInVienna` in `frontend/src/lib/vienna.ts`): Tippen außerhalb setzt sie nicht, Ziehen nach außerhalb springt zurück.
- Die Grenzdatei liegt jetzt in `shared/data/wien-grenze.json`, weil das Docker-Image des Backends keine Frontend-Dateien enthält. `CLAUDE.md` erlaubt dafür Daten unter `shared/data/`.

> Kannst du die Grenze rund um Wien nicht so dick ziehen? Eine etwas dünnere Linie würde reichen.

Grenzlinie 1,2 px mit 60 % Deckkraft statt 2,5 px mit 75 %.

## Entscheidungen

| Thema | Entscheidung | Grund |
|---|---|---|
| Datenquelle | Open Data Wien, Landesgrenze Wien, CC BY 4.0 | Amtliche Grenze; Quellenangabe in der Attribution der Karte |
| Detailgrad | Douglas-Peucker mit 15 m Toleranz: 5 637 → 596 Punkte, 12 KB (`shared/data/wien-grenze.json`) | Auf der Karte kein sichtbarer Unterschied, kleine Datei im Frontend-Bundle |
| Darstellung | Fläche „ganze Welt mit Wien als Loch“, hellgrau (`#d9dde1`, 70 %), über Straßen und Beschriftungen; dünne dunkle Linie an der Grenze (1,2 px); Kreise von Tipps und Antworten liegen darüber | Außerhalb bleibt erkennbar, aber deutlich nicht Teil des Spiels |
| Bewegung | `maxBounds` = Grenze plus ca. 10 km Rand, `minZoom` 9 | Man kann nicht weit von Wien weg verschieben oder ganz herauszoomen |
| Erneuern | `node frontend/scripts/vienna-boundary.mjs` lädt und vereinfacht in einem Schritt | Nachvollziehbar; mit der heruntergeladenen Datei geprüft, ergibt dieselbe Datei |

## Was geändert wurde

- `shared/data/wien-grenze.json` (neu), `backend/src/vienna.ts` (neu), `lobby/lobbies.ts` (`requireInVienna`), `frontend/src/lib/vienna.ts` (neu: Maske, Grenze, Grenzen für das Verschieben, Quellenangabe), `frontend/scripts/vienna-boundary.mjs` (neu).
- `frontend/src/components/GameMap.tsx`: Maske, Grenzlinie, `maxBounds`, `minZoom`.
- `frontend/tsconfig.json`: `resolveJsonModule` für den JSON-Import.
- `README.md`: Abschnitt „Stadtgrenze“; veralteter Satz zu Parkbäumen und Karteneinstellungen ersetzt.

## Stand

Geprüft: Typecheck, `npm test` (19 Tests, darunter Versteck, Position und Tipp in Schwechat abgelehnt, ohne Lebensverlust) und Build ohne Fehler. Punkt-in-Wien mit Stephansdom, Schönbrunn, Donauinsel (drin) und Schwechat, Klosterneuburg, Mödling (draußen) geprüft. Im Browser nicht angesehen (Sandbox lädt keine Kartenkacheln).

## Offene Punkte

- Farbe und Deckkraft der Maske im Browser abstimmen; in der 3D-Ansicht prüfen, ob Gebäude außerhalb sauber überdeckt sind.
- Thermometer-Punkte dürfen noch außerhalb liegen; schadet nicht, ließe sich aber ebenso prüfen.
