# Wo (b)ist? – Hinweise für Agents

Geografisches Multiplayer-Versteckspiel für Wien. Spielidee und Fragentypen: `README.md`. Entscheidungen und Verlauf: `sessions/`. Aufgabenverteilung für parallele Agents: `docs/agents/`.

Sprache im Code, in Kommentaren, Commits und Doku: **Deutsch**. Bezeichner im Code: Englisch.

## Befehle

```bash
npm install          # Workspaces frontend + backend
npm run dev          # Backend :3000, Frontend :5173 (Proxy für /api und /socket.io)
npm run typecheck    # tsc in beiden Workspaces
npm test             # Backend-Tests (node:test, In-Memory-SQLite, echter Socket-Server auf localhost)
npm run build        # Frontend-Build
```

Vor jedem Commit: `npm run typecheck && npm test && npm run build`.

## Architektur

```
shared/socket-events.ts   Typen aller Socket-Events, LobbyState, Player (nur Typen)
shared/questions.ts       Frage- und Antworttypen, je Typ ein Interface
shared/data/              Daten für Frontend und Backend, z. B. wien-grenze.json (Stadtgrenze)
backend/src/
  lobby/lobbies.ts        Lobbies, Phasen, Verstecke, Tipps (Arbeitsspeicher)
  game/events.ts          Spiel-Ereignisse (game:started, player:found, guess:missed, game:finished)
  questions/              ein Handler pro Fragentyp, Registry in index.ts
  geodata/index.ts        Lesezugriff auf Bezirke und POIs (Umkreis, Suche, einzelner POI)
  geo.ts                  Abstand (Haversine), Punkt-in-Fläche
  socket/                 context.ts (Helfer), sessions.ts (Spieler-ID aus Token, Wiederverbinden), lobby.ts, game.ts, questions.ts, index.ts (Registrierung)
  routes/                 REST unter /api (health, pois: Suche für Fragen mit Ortsauswahl)
backend/test/             *.test.ts, setup.ts setzt DATABASE_PATH=:memory:
frontend/src/
  App.tsx                 React Router: / (Lobbies), /lobby/:id/beitreten, /lobby/:id (Warteraum, Spiel, Ergebnis)
  components/             LobbyList → JoinLobby → WaitingRoom → GameScreen → RoundResult
  questions/              ein UI-Modul pro Fragentyp, Registry in index.ts
  lib/                    socket.ts, geo.ts (Kreise auf der Karte)
database/migrations/      NNN_name.sql, laufen beim Backend-Start
```

Spielphasen: `waiting → hiding → seeking → waiting`. Bei Spielende geht das Ergebnis als `game:finished` (Status `finished`) an die Lobby, die Lobby selbst ist sofort wieder `waiting` und offen.

Neuladen: Jeder Browser-Tab hat ein geheimes Token (`sessionStorage`, `frontend/src/lib/socket.ts`); der Server macht daraus immer dieselbe Spieler-ID. Bei Verbindungsabbruch bleibt man `RECONNECT_GRACE_SECONDS` (Standard 120) in der Lobby; `session:resume` liefert danach Lobby und eigenes Versteck.

## Erweiterungspunkte (statt bestehende Dateien umzubauen)

- **Neuer Fragentyp:** Interfaces in `shared/questions.ts` und je eine Zeile in den Unions `Question`/`Answer`; `backend/src/questions/<typ>.ts` (`QuestionHandler<'typ'>`) und eine Zeile in `questions/index.ts`; `frontend/src/questions/<typ>.tsx` (`QuestionUi<'typ'>`) und eine Zeile in `questions/index.ts`. tsc meldet, wenn ein Teil fehlt. Vorbild: `radar.ts` / `radar.tsx`. Punkte auf der Karte wählt ein Formular über `pickPoints()`, eine Vorschau vor dem Fragen (z. B. gewählter Ort) zeigt es über `onPreview()`. Vorbild für Fragen mit POI-Auswahl: `poi-radius.ts` / `poi-radius.tsx`.
- **Geodaten in Fragen:** nur über `backend/src/geodata/index.ts`, kein SQL in Fragen. Neue Lesefunktionen dort ergänzen.
- **Auf den Spielverlauf reagieren** (Punkte, Statistik, Persistenz): `gameEvents.on(…)` aus `backend/src/game/events.ts`, nicht `lobbies.ts` ändern.
- **Neue Socket-Events:** Typ in `shared/socket-events.ts` am Ende von `ClientToServerEvents`/`ServerToClientEvents`; Handler in eigener Datei `backend/src/socket/<bereich>.ts` mit `register…Handlers(context)` und `respond(ack, () => …)`, eine Zeile in `socket/index.ts`.
- **Spieler-ID:** nur über `context.playerId` (`playerIdOf()` in `socket/context.ts`), nie `socket.id` direkt. Das Token aus dem Handshake nie weitergeben, nur die Spieler-ID.
- **Neue REST-Endpunkte:** eigene Datei in `backend/src/routes/`, eine Zeile in `routes/index.ts`.
- **CSS:** Neue Komponenten bekommen eine eigene CSS-Datei daneben (`Leaderboard.css`, per `import './Leaderboard.css'`). `index.css` nur für Globales.

## Regeln für den Code

- **Backend ohne Build:** Node ≥ 24 führt `.ts` direkt aus. Relative Imports mit Endung (`./db.ts`). Keine TypeScript-Syntax, die Code erzeugt: kein `enum`, `namespace`, keine Constructor-Parameter-Properties (`erasableSyntaxOnly`).
- **shared/** enthält Typen (nur mit `import type` importieren) und unter `shared/data/` JSON-Daten für beide Seiten. Das Frontend importiert sie, das Backend liest sie mit `readFileSync` (Vorbild `backend/src/vienna.ts`).
- **Gespielt wird nur in Wien:** Versteck, Position und Tipp außerhalb der Stadtgrenze lehnt `lobby/lobbies.ts` ab (`requireInVienna`).
- **Fehler für Nutzer*innen** als `LobbyError` werfen; `respond()` gibt die Meldung per Acknowledgement zurück. Andere Fehler werden geloggt und als „Unbekannter Fehler“ gemeldet.
- **Eingaben vom Client sind ungeprüft:** Koordinaten mit `parseLngLat()`, Fragen im jeweiligen Handler validieren.
- **Verstecke verlassen den Server nie** (nur `hasHidingSpot`), außer das eigene an die Person selbst (`session:resume`). Fragen und Antworten gehen nur an die fragende Person.
- **Schema-Änderungen** als neue Migration, bestehende Dateien nie ändern. Nummern sind pro Aufgabe reserviert (siehe `docs/agents/README.md`), damit parallele Branches nicht kollidieren.
- **MapLibre 6:** kein Default-Export (`import { Map as MapLibreMap } from 'maplibre-gl'`); `setWorkerUrl()` in `GameMap.tsx` nicht entfernen, sonst bleibt die Karte grau.
- **Neue Abhängigkeiten** nur, wenn nötig, und im PR nennen (`package-lock.json` ist ein Konfliktherd). Geometrie bisher ohne Turf.js (`geo.ts`).
- **Tests:** Backend-Logik mit `node:test` in `backend/test/`. Geodaten-Tests legen eigene kleine Testdaten in der In-Memory-DB an (Vorbild `geodata.test.ts`).

## Arbeiten im Team

- Ein Branch pro Aufgabe (`feature/<thema>`), PR nach `main`, vor dem PR auf `main` rebasen.
- Am Ende einer Session ein Protokoll in `sessions/JJJJ-MM-TT-<thema>.md` (Verlauf, Entscheidungen, Stand, offene Punkte), wie die bestehenden.
- Dateien, die einer anderen Aufgabe gehören (`docs/agents/README.md`), nur minimal ändern (eine Zeile registrieren) und das im PR erwähnen.
