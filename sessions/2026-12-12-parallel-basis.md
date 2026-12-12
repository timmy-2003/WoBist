# Session 2026-12-12 – Basis für parallele Agents

Fabian Gerö mit Claude Code (Claude Opus 5.5). Fortsetzung von [2026-12-12-lobbies.md](2026-12-12-lobbies.md).

## Verlauf

> Verschaffe dir einen Überblick über das Projekt und die bisherigen Implementierungen. Das Ziel ist jetzt einen Stand zu schaffen von dem mehrere Agents parallel aus arbeiten können. Erstelle anschließend eine Aufteilung was die Agents gleichzeitig implementieren sollen.

### Befund

- `main` (PR #4, Philipp): Lobbies, Phasen, Tipps mit Leben, Radar und Thermometer.
- `feature/rundenablauf` (Fabian, nicht gemergt) hat den Rundenablauf parallel zu PR #4 gebaut. Ein Merge ergibt Konflikte in 5 Dateien. Neu gegenüber `main` sind dort nur `game:restart` und der Ergebnis-Bildschirm. Beides ist hier übernommen, der Branch ist damit überholt.
- Konfliktherde für paralleles Arbeiten: `switch` in `questions.ts`, alle Socket-Events in einer Datei, Fragen-UI fest in `GameScreen.tsx` (321 Zeilen), Spieler-ID = `socket.id` an vielen Stellen, keine Tests, Regeln nur in Session-Protokollen.

### Umbau (Verhalten unverändert, außer Neustart und Ergebnis-Bildschirm)

| Was | Vorher | Nachher |
|---|---|---|
| Fragentypen (Typen) | in `shared/socket-events.ts` | `shared/questions.ts`, ein Interface pro Typ; `socket-events.ts` re-exportiert |
| Fragen (Backend) | `switch` in `questions/questions.ts` | `questions/radar.ts`, `thermometer.ts`, Registry `questions/index.ts`; tsc erzwingt einen Handler pro Typ |
| Fragen (Frontend) | fest in `GameScreen.tsx` | `frontend/src/questions/` mit Formular, Antworttext und Kartendarstellung pro Typ; Punktwahl über `pickPoints()` |
| Fragen-Kontext | `asker`, `otherHidingSpots` | zusätzlich `ownHidingSpot` (für „selber Bezirk wie meins?“) und `lobby` |
| Socket-Handler | eine Datei | `socket/context.ts` (`respond()`, `HandlerContext`), `lobby.ts`, `game.ts`, `questions.ts` |
| Spieler-ID | `socket.id` überall | `context.playerId` aus `playerIdOf()`, eine Stelle für Wiederverbinden/Accounts |
| Spiel-Ereignisse | – | `backend/src/game/events.ts`: `game:started`, `player:found`, `guess:missed`, `game:finished` |
| Geodaten | nur Tabellen | `backend/src/geodata/index.ts` mit Lesefunktionen; `geo.ts` mit `pointInArea` und `nearestDistanceMeters` |
| Neustart | – | `game:restart` (`finished → waiting`), `RoundResult.tsx` |
| Tests | – | `npm test`: `node:test`, In-Memory-SQLite, ein echter Socket-Server auf localhost |
| Regeln | in `sessions/` | `CLAUDE.md` |

## Entscheidungen

| Thema | Entscheidung | Grund |
|---|---|---|
| Rundenablauf-Branch | Statusnamen und Logik von `main` behalten (`seeking`, `winnerName`), aus dem Branch nur Neustart und Ergebnis-Bildschirm übernehmen | `main` ist weiter (Tipps, Fragen) |
| Spielende im Frontend | `finished` zeigt `RoundResult` statt der Karte | „Neue Runde“ braucht einen eigenen Bildschirm; Karte mit aufgedeckten Verstecken kommt in Aufgabe 4 |
| Test-Framework | `node:test` (eingebaut), `socket.io-client` als devDependency im Backend | keine weitere Abhängigkeit; Node führt die Tests direkt als `.ts` aus |
| Geodaten-Schnittstelle | Funktionen in `geodata/index.ts` jetzt schon implementiert (einfach, getestet) | Import (Aufgabe 1) und Fragen (Aufgabe 2) können gleichzeitig starten |
| Nächster Park | Abstand zum nächsten Eckpunkt der Fläche | genügt für „derselbe Park?“; kann Aufgabe 1 verfeinern |
| GeoJSON-Typen im Backend | eigene minimale Typen in `geo.ts` | keine Abhängigkeit nötig |
| Aufteilung | 5 Aufgaben mit Datei-Zuständigkeit und reservierten Migrationsnummern, siehe `docs/agents/` | parallele Branches sollen sich möglichst nicht berühren |

## Stand

Geprüft: `npm run typecheck`, `npm run build` und `npm test` (9 Tests: Geometrie, Geodaten mit Testdaten, ganze Runde über die Module, ganze Runde über echte Sockets inklusive Neustart) laufen ohne Fehler, der Socket-Test dreimal hintereinander. Das Backend startet und `/api/health` liefert 200. Die Oberfläche im Browser ist nach dem Umbau **nicht** durchgeklickt (Fragen-Formulare, Thermometer-Punktwahl, Ergebnis-Bildschirm).

## Offene Punkte

- Einmal im Browser durchspielen: Radar, Thermometer (A und B wählen, Abbrechen durch Wechsel des Fragentyps), Ergebnis, „Neue Runde“.
- `feature/rundenablauf` und der lokale Branch `setup-fabian` (ohne eigene Commits) können gelöscht werden.
- Teamfragen aus `docs/agents/README.md` klären, vor allem: wer baut die POI-Fragen schon?
