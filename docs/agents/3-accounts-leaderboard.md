# Aufgabe 3: Accounts und Leaderboard

Branch `feature/accounts` · Migrationsnummer `003` · Übersicht: [README.md](README.md)

## Ziel

Spieler*innen können ein Konto anlegen und sich anmelden. Für jedes gefundene Versteck gibt es Punkte, die im Konto gespeichert werden. Ein Leaderboard zeigt die Punktestände aller (README → „Dashboard & Leaderboard“).

## Gehört dir

`backend/src/auth/`, `backend/src/stats/`, `backend/src/routes/{auth,leaderboard}.ts`, `backend/src/socket/auth.ts`, `frontend/src/components/auth/`, `frontend/src/components/leaderboard/`, `frontend/src/lib/auth.ts`, Migrationen `003_*.sql`.

Gemeinsam genutzt, nur klein ändern: `App.tsx` (Login einbinden), `frontend/src/lib/socket.ts` (Token im Handshake), `backend/src/socket/context.ts` (`userId` in `SocketData`), `socket/lobby.ts` (Name aus dem Konto).

## Vorgaben

- **Keine neuen Abhängigkeiten für Krypto:** Passwörter mit `node:crypto` `scrypt` und Salt, Vergleich mit `timingSafeEqual`. Sitzungen als zufälliges Token (`randomBytes`) in einer Tabelle `sessions`, Ablaufdatum.
- REST: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`. Token als `Authorization: Bearer …`. Im Frontend in `localStorage`.
- Socket: Token im Handshake (`auth.token`), Middleware `io.use()` in `socket/auth.ts` setzt `socket.data.userId`. Ohne Token bleibt `userId` leer (Gast).
- **Gäste bleiben möglich** (Vorschlag, im Team bestätigen): Gäste spielen mit, bekommen aber keine Punkte. So können die anderen Aufgaben weiter ohne Login testen.
- **Spieler-ID ≠ User-ID:** Die Spieler-ID kommt aus `playerIdOf()` (Aufgabe 4 macht sie stabil). Diese Aufgabe ersetzt sie nicht, sondern merkt sich die Zuordnung Spieler-ID → `userId`. Siehe `docs/agents/README.md`, Abschnitt Abhängigkeit.
- **Punkte über Spiel-Ereignisse:** `gameEvents.on('player:found', …)` und `on('game:finished', …)` in `backend/src/stats/`. `lobbies.ts` nicht ändern. Punkteschema vorschlagen und im Protokoll festhalten (z. B. 100 pro gefundenem Versteck, 200 für den Sieg).
- Die Tabellen `games`, `game_players`, `guesses`, `questions` aus `001_init.sql` passen nicht ganz zum heutigen Spiel (z. B. `target_id` bei Fragen an alle, `user_id NOT NULL` trotz Gästen). Nur speichern, was das Leaderboard braucht; Anpassungen als `003_…`-Migration.

## Aufgaben

1. Migration, Registrierung, Login, Logout, `me`, mit Tests (`backend/test/auth.test.ts`, REST über `fetch` gegen einen Server auf Port 0, wie `socket.test.ts`).
2. Frontend: Anmelde- und Registrierungsformular vor der Lobby-Liste mit „als Gast spielen“. Beim Beitreten ist der Name mit dem Benutzernamen vorbelegt.
3. Socket-Middleware und Zuordnung Spieler → Konto.
4. Punkte aus den Spiel-Ereignissen in `users.total_points` und einer Statistik-Tabelle (gefundene Verstecke, Siege, Runden).
5. `GET /api/leaderboard` und eine Leaderboard-Ansicht (erreichbar von der Lobby-Liste), dazu ein persönliches Dashboard mit eigenen Punkten und Erfolgen.

## Fertig, wenn

- Tests für Registrierung (doppelter Name/E-Mail, schwaches Passwort), Login (falsches Passwort), abgelaufenes Token, Punktevergabe nach einer gespielten Runde.
- Passwort-Hashes und Tokens erscheinen nie in Antworten oder Logs.
- `npm run typecheck && npm test && npm run build` grün, Session-Protokoll in `sessions/`.
