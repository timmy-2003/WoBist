# Aufgabe 4: Spielablauf und Regeln

Branch `feature/spielablauf` · Migrationsnummer `004` (falls nötig) · Übersicht: [README.md](README.md)

## Ziel

Eine Runde ist mit mehreren Leuten am Handy robust spielbar: Neuladen wirft niemanden raus, das Spielgebiet ist begrenzt, und am Ende sieht man, wo alle versteckt waren.

## Gehört dir

`backend/src/lobby/lobbies.ts`, `backend/src/socket/{game,lobby}.ts`, `backend/src/game/`, `frontend/src/components/{GameScreen,GameMap,WaitingRoom,RoundResult,LobbyList,JoinLobby}.tsx`.

Gemeinsam genutzt: `backend/src/socket/context.ts` (`playerIdOf`), `App.tsx`, `shared/socket-events.ts` (nur anhängen).

## Aufgaben (jeweils eigener Commit)

1. **Stabile Spieler-ID, als erster kleiner PR.** Aufgabe 3 baut darauf auf. Der Client erzeugt einmal ein `playerToken` (`crypto.randomUUID()`), speichert es in `localStorage` und schickt es im Handshake (`io({ auth: { playerToken } })`). `playerIdOf()` in `socket/context.ts` nimmt es aus `socket.handshake.auth` (validieren; Fallback Socket-ID). Wichtig: Die Spieler-ID wird an alle in der Lobby geschickt (`Player.id`). Deshalb ist das öffentliche `id` nicht das geheime Token, sonst könnte man sich als jemand anderes ausgeben. Zum Beispiel öffentliche ID = Hash des Tokens.
2. **Wiederverbinden.** Wer die Verbindung verliert, bleibt eine Zeit lang (z. B. 60 s) in der Lobby, markiert als `connected: false`. Verbindet sich dieselbe Spieler-ID neu, landet sie wieder im Spiel, samt eigenem Versteck (neues Event, z. B. `session:resume`, mit Lobby und Versteck nur an diese Person). Erst nach Ablauf wird sie entfernt. Im Frontend: kein Rauswurf mehr bei kurzer Trennung, stattdessen ein Hinweis „Verbindung wird wiederhergestellt“.
3. **Mindestanzahl:** Start erst ab 2 Personen (allein endet die Runde sofort). Der Warteraum zeigt das an.
4. **Verstecke aufdecken:** Bei `finished` bekommen alle die Verstecke aller (z. B. Feld `revealedHidingSpots` im `LobbyState`, nur in `finished` gefüllt). `RoundResult` zeigt eine Karte mit Verstecken, Tipps und Gewinner*in.
5. **Spielgebiet pro Lobby:** Innere Stadt, Prater und Schönbrunn bekommen je ein Gebiet (Mittelpunkt und Radius, oder Polygon). Versteck, Position und Tipp außerhalb werden abgelehnt. Die Karte startet dort und zeigt die Grenze. Kreis genügt für den Anfang (`circlePolygon` gibt es schon).
6. **Optional:** Zeitlimit für die Versteckphase mit Countdown; Fragen-Limit pro Person; Lobby-Ersteller*in startet (statt jede*r).

## Hinweise

- Die Spiellogik ist reine Funktion über den Lobby-Zustand und gut testbar: `backend/test/game.test.ts` erweitern. Socket-Verhalten (Wiederverbinden) in `backend/test/socket.test.ts`.
- Bestehende Spiel-Ereignisse in `game/events.ts` nicht umbenennen, Aufgabe 3 hört darauf. Neue dürfen dazukommen.
- `LobbyState` geht an alle: nie Verstecke vor `finished` hineinschreiben. Ein Test prüft das schon.
- Fragen-UI (`frontend/src/questions/`) gehört Aufgabe 2; `GameScreen` bindet sie nur ein.

## Fertig, wenn

- Tests: Neuverbindung innerhalb und nach der Frist, Start mit 1 Person abgelehnt, Verstecke erst in `finished` sichtbar, Versteck außerhalb des Gebiets abgelehnt.
- Einmal mit zwei Browserfenstern durchgespielt, dabei eines neu geladen.
- `npm run typecheck && npm test && npm run build` grün, Session-Protokoll in `sessions/`.
