# Parallele Arbeit: Aufteilung auf Agents

Stand: 2026-12-12, Basis ist der Branch `setup/parallel-basis` (nach dem Merge: `main`).

Fünf Aufgaben, die gleichzeitig laufen können. Jede hat ein eigenes Briefing in diesem Ordner. Einen Agent startet man mit:

> Lies `CLAUDE.md` und `docs/agents/<nr>-<thema>.md` und setze die Aufgabe um. Arbeite auf dem Branch `feature/<thema>`.

| Nr. | Aufgabe | Branch | Migration | hängt ab von |
|---|---|---|---|---|
| 1 | [Geodaten-Import](1-geodaten.md) | `feature/geodaten` | `002_…` | – |
| 2 | [Geo-Fragen](2-geo-fragen.md) | `feature/geo-fragen` | – | 1 nur für echte Daten; bis dahin Testdaten |
| 3 | [Accounts und Leaderboard](3-accounts-leaderboard.md) | `feature/accounts` | `003_…` | – |
| 4 | [Spielablauf und Regeln](4-spielablauf.md) | `feature/spielablauf` | `004_…` (falls nötig) | – |
| 5 | [Deployment, HTTPS und Mobile](5-deployment-mobile.md) | `feature/deployment` | – | – |

Danach (nicht parallel zu 4, weil dieselben Dateien): **Real-Life-Modus mit GPS**. Er braucht HTTPS aus Aufgabe 5 und die Regeln aus Aufgabe 4.

## Wem gehört welche Datei

„Gehört“ heißt: Nur diese Aufgabe ändert die Datei inhaltlich. Andere dürfen dort höchstens **eine Zeile registrieren** (Import und Eintrag) und nennen das im PR.

| Datei / Ordner | gehört | andere dürfen |
|---|---|---|
| `database/seeds/`, `data/`, `backend/src/geodata/` | 1 | 2: neue Lesefunktion in `geodata/index.ts` ergänzen, wenn 1 sie noch nicht hat (nur anhängen) |
| `backend/src/questions/<neu>.ts`, `frontend/src/questions/<neu>.tsx`, `backend/src/routes/geodata.ts` | 2 | – |
| `shared/questions.ts` | 2 | – |
| `backend/src/auth/`, `backend/src/stats/`, `backend/src/routes/{auth,leaderboard}.ts`, `backend/src/socket/auth.ts`, `frontend/src/components/{auth,leaderboard}/`, `frontend/src/lib/auth.ts` | 3 | – |
| `backend/src/lobby/lobbies.ts`, `backend/src/socket/game.ts`, `backend/src/socket/lobby.ts`, `frontend/src/components/{GameScreen,GameMap,WaitingRoom,RoundResult}.tsx` | 4 | 3: in `socket/lobby.ts` den Namen aus dem Account übernehmen (klein halten) |
| `docker-compose.yml`, `*/Dockerfile`, `frontend/nginx.conf`, `frontend/vite.config.ts`, `frontend/src/index.css` | 5 | alle: eigene CSS-Datei pro Komponente statt `index.css` |
| `shared/socket-events.ts` | gemeinsam | nur **anhängen** (neue Events/Felder am Ende des Abschnitts), nichts umbenennen |
| `backend/src/socket/context.ts` (`SocketData`, `playerIdOf`) | gemeinsam | 3 ergänzt `userId` in `SocketData`; 4 ändert `playerIdOf` fürs Wiederverbinden. **3 und 4 sprechen sich ab** (siehe unten) |
| `frontend/src/App.tsx` | gemeinsam | 3: Login vor der Lobby-Liste, Leaderboard-Link; 4: Wiederverbinden. Möglichst als eigene Komponente oder eigener Hook, in `App.tsx` nur einbinden |
| `backend/src/socket/index.ts`, `backend/src/routes/index.ts`, `*/questions/index.ts` | gemeinsam | je eine Zeile registrieren |
| `README.md`, `CLAUDE.md` | gemeinsam | eigene Abschnitte ergänzen |

## Die eine echte Abhängigkeit: Spieler-ID (3 ↔ 4)

Heute ist die Spieler-ID die Socket-ID (`playerIdOf()` in `backend/src/socket/context.ts`). Nach einem Neuladen ist man eine neue Person.

- **4 (Wiederverbinden)** führt eine stabile Spieler-ID ein: Der Client erzeugt einmal ein zufälliges `playerToken`, speichert es in `localStorage` und schickt es im Handshake (`io({ auth: { playerToken } })`). `playerIdOf()` liest es aus `socket.handshake.auth`. Das passiert **zuerst** und als kleiner eigener PR, damit 3 darauf aufbauen kann.
- **3 (Accounts)** ordnet nach dem Login der Verbindung zusätzlich `socket.data.userId` zu. Die Spieler-ID bleibt das `playerToken`. Accounts ersetzen sie nicht, sonst kollidieren beide Aufgaben in denselben Zeilen.

## Merge-Reihenfolge

1. `setup/parallel-basis` nach `main` (diese Basis).
2. Kleine PRs zuerst: 4a (stabile Spieler-ID), 1a (Bezirke importiert).
3. Danach in beliebiger Reihenfolge; vor jedem PR auf `main` rebasen und `npm run typecheck && npm test && npm run build`.

## Offene Teamfragen (vorläufig entschieden, im Team bestätigen)

- 0 Leben = ausgeschieden (README regelt das nicht).
- Fragen und Antworten sieht nur die fragende Person.
- Ist ein Login Pflicht oder gibt es Gäste? Vorschlag für Aufgabe 3: Gäste bleiben möglich und bekommen keine Punkte, damit die anderen Aufgaben weiter ohne Login testen können.
- Laut Protokoll vom 2026-12-12 baut „ein Kollege“ schon an POI-Fragen. **Vor dem Start von Aufgabe 2 klären, wer das ist.** Entweder übernimmt diese Person Aufgabe 2, oder ihr Stand fließt dort ein.
