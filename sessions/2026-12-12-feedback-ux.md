# Session 2026-12-12 – Feedback: geführter Einstieg, Toolbar, Radar-Limit, Startbedingung

Philipp Huber mit Claude Code (Claude Opus 5.5). Branch `feature/feedback-ux`, aufbauend auf `main` (46ca1f1).

## Verlauf

> User Guidance: Das Auswählen des Verstecks soll zuerst automatisch aktiv sein und durch einen Text mittig oben soll man darauf hingewiesen werden „Wähle ein Versteck aus“. Danach soll automatisch auf die Auswahl der aktuellen Position umgeschaltet werden mit „Wähle deine aktuelle Such-Position aus“.
> Die Hauptkarte (wo ausgewählt werden kann, welche Art von Suche/Frage/Radar aktiviert wird) soll auf eine Toolbar abgeändert werden. Die Toolbar soll am Phone rechts unten sein (jedes Icon ein Suchtyp) und am Laptop in der Mitte unten.
> Der Suchtyp Radar soll nur maximal 1 km sein, und man darf ihn nur 2-mal pro Minute ausführen.
> Wenn eine Radius-Abfrage positiv ausgeht, soll der Radius grün angezeigt werden, wenn negativ, dann rot.
> Wenn in einer Lobby schon Personen beigetreten sind, dann soll diese umrandet werden.
> In einer Lobby müssen sich mindestens zwei Spieler befinden, bevor sie startbar ist.

Danach: „Ich kann die Features auch einfach selbst testen.“ – die automatische Prüfung im Browser wurde nach zwei Läufen beendet.

### Nachbesserungen

> Nach dem Versteck-Setzen soll das Versteck bis zum Bestätigen auch per Drag and Drop noch verschiebbar sein. Wenn man in der „Orte“-Suche einen Ort aus der Vorschlagsliste auswählt, soll dieser auch gleich als Suchbegriff übernommen werden. Anstatt des Feldes „SUCHE LÄUFT / Lobby 1“ mittig oben kannst du dort die drei Herzen in Rot darstellen.

- **Versteck ziehen:** `GameMap` kann jetzt jeden Punkt verschiebbar machen (`MapPoint.draggable`, Rückmeldung mit dem Schlüssel des Punkts über `onPointMoveStart`/`onPointMove`). Bisher ging das nur für den eigenen Positions-Marker. Die Versteck-Vorschau ist bis zum Bestätigen verschiebbar, per Ziehen oder Tippen.
- **Ortssuche:** Ein gewählter Vorschlag steht danach im Suchfeld. Solange der Suchbegriff genau dem gewählten Ort entspricht, wird nicht neu gesucht; die Liste bleibt stehen.
- **Kopfzeile:** Statt Phase und Lobby-Name stehen dort drei rote Herzen (leere Herzen blass), auf allen Bildschirmgrößen. Die Herzen in der Toolbar sind dafür entfernt.

### Logo

> Wir würden gerne dieses Logo verwenden, ganz oben im Startscreen.

Das Logo (Pin mit Riesenrad, Stephansdom und Kind mit Kappe, darunter „Wo(b)ist?“) ersetzt Pin-Icon und Schriftzug in der Kopfzeile aller Seiten außerhalb des Spiels (`frontend/src/assets/logo.png`, `App.tsx`, `Lobby.css`): 104 px hoch, bis 760 px Breite 78 px. Das Bild hat weißen Hintergrund, passend zur Kopfzeile; deren Innenabstand ist kleiner, weil das Logo selbst Rand hat. Die Datei ist vorerst das Original (1448 × 1086, 1,2 MB); `sips` darf in der Sandbox des Agents nicht verkleinern, der Befehl dafür steht unter „Offene Punkte“.

> Bei einem Klick auf das Logo soll man auf die „Home“-Seite zurückgeleitet werden.

Das Logo ist ein Link auf `/`. Bisher leitete `/` jede Person, die in einer Lobby ist, sofort zurück in die Lobby; ein Klick aufs Logo im Warteraum hätte also nichts bewirkt. Jetzt ist die Startseite immer erreichbar. Man bleibt in der Lobby (verlassen nur über „Lobby verlassen“) und sieht in der Lobby-Liste „Du bist noch in Lobby X“ mit „Zurück zur Lobby“. Tritt man von dort einer anderen Lobby bei, verlässt man die alte automatisch (wie bisher im Backend).

> Im Game sollte man nicht auf das Logo klicken können.

Das Logo ist nur noch ein Link, solange man in keiner Lobby ist (Lobby-Liste, Beitreten). In Warteraum und Ergebnis ist es ein reines Bild; in der Spielansicht ist die Kopfzeile ohnehin ausgeblendet. Der Hinweis „Du bist noch in Lobby X“ auf der Startseite bleibt für den Fall, dass jemand `/` direkt aufruft.

> Bitte das Logo durch dieses ersetzen.

Neues Logo im Querformat (Pin mit Strahlen und Schriftzug „Wo(b)ist?“, 2172 × 724, 440 KB) in `frontend/src/assets/logo.png`; Höhe 90 px, bis 760 px Breite 64 px.

> Das „Live“ ganz oben in der Mitte soll weg. Und wir haben eine neue Lobby gestartet und es waren schon drei Antworten drinnen? Diese sollten ja gelöscht werden, wenn man eine neue Lobby startet.

- „Live“ in der Kopfzeile der Spielansicht entfernt (`GameMap.tsx`, `index.css`).
- **Alte Antworten in neuer Runde:** Antworten liegen im `sessionStorage` des Tabs, bisher unter Lobby + Rundenzähler (`lobby-1:1`). Der Zähler lag im Arbeitsspeicher des Servers und begann nach jedem Neustart (Deployment, `node --watch` im Dev-Modus) wieder bei 1. Die erste Runde nach einem Neustart hatte also denselben Schlüssel wie eine alte Runde im selben Tab und lud deren Antworten. Ersetzt durch `LobbyState.gameId`: eine zufällige ID pro Spielstart (`randomUUID`). Alte Einträge räumt `saveAsked` beim nächsten Speichern weg. Test in `game.test.ts`: neue Runde, neue ID.

## Entscheidungen

| Thema | Entscheidung | Grund |
|---|---|---|
| Geführte Schritte | Ohne Versteck ist die Versteckwahl sofort aktiv, danach die Such-Position; Hinweis oben mittig. Gilt auch in der Suchphase, falls noch keine Position gesetzt ist | Vorgabe |
| Versteck bestätigen | Ein Tipp auf die Karte setzt zuerst eine Vorschau („Hier verstecken?“), erst der Button „Hier verstecken“ setzt es | Das Versteck ist danach gesperrt; ohne Bestätigung würde ein versehentlicher Tipp beim Verschieben der Karte es endgültig setzen |
| Toolbar | Tipp, ein Icon pro Fragentyp (aus der Registry), Antworten (mit Anzahl). Laptop unten mittig waagrecht, Phone (bis 650 px) rechts unten senkrecht | Vorgabe. Neue Fragentypen erscheinen automatisch; jeder Typ bringt sein Icon mit (`QuestionUi.icon`) |
| Formulare und Antworten | kleines Fenster über der Toolbar (Phone: links daneben): Frage-Formular, neueste Antwort, alle Antworten oder Meldung; schließbar | Ersetzt die große Karte; die Karte bleibt frei |
| Radar | 250 m, 500 m, 1 km; höchstens 2 pro Minute und Person, vom Server erzwungen (`backend/src/questions/radar.ts`). Ungültige Anfragen zählen nicht. Die Toolbar sperrt den Button mit Countdown (`QuestionUi.limit`) | Vorgabe; der Server ist maßgeblich, das Frontend zeigt nur an |
| Farben | Radius-Antworten (Radar, Ort): innerhalb grün, außerhalb rot (vorher grau) | Vorgabe |
| Lobby-Liste | Lobbies mit mindestens einer Person bekommen einen limettengrünen Rahmen | Vorgabe |
| Start | mindestens 2 Spieler*innen (`MIN_PLAYERS_TO_START` im Backend); im Warteraum ist der Button bis dahin gesperrt, mit Hinweis | Vorgabe; löst auch „allein startet man direkt ins Spielende“ |

## Was geändert wurde

- Backend: `lobby/lobbies.ts` (Mindestanzahl), `questions/radar.ts` (Radien, Limit), `shared/questions.ts` (`RadarRadius`).
- Frontend: `GameScreen.tsx` und `GameScreen.css` neu aufgebaut (Hinweis, Toolbar, Fenster); `questions/types.ts` (`icon`, `limit`), Icons in `radar.tsx`, `thermometer.tsx`, `poi-radius.tsx`; `GameMap.tsx` (rot für außerhalb); `LobbyList.tsx` und `Lobby.css` (Rahmen); `WaitingRoom.tsx` (Mindestanzahl); `poi-radius.css` (Trefferliste nicht mehr vom Fenster-Button-Stil überschrieben); `index.css` (ungenutzte Regeln des alten Panels entfernt).
- Tests: `game.test.ts` prüft Start allein, Radien bis 1 km, Limit pro Person und dass ungültige Anfragen nicht zählen.

## Stand

Geprüft: `npm run typecheck`, `npm test` (19 Tests) und `npm run build` ohne Fehler. Zusätzlich zwei Durchläufe mit Playwright (Phone 390×844 und Laptop 1280×800, zwei Personen), von Philipp außerhalb der Sandbox gestartet: Startsperre allein, Reihenfolge der Hinweise, Versteck-Vorschau, Toolbar auf beiden Größen, Radar-Sperre nach 2 Fragen (Countdown 60 s, auch nach Neuladen), Ort-Suche, Fehltipp mit neutraler Meldung, Neuladen mitten im Spiel. Danach behoben: doppelter Typname in der Antwort („Radar: Radar: …“) und limettengrüne Suchtreffer; diese beiden Korrekturen sind nicht mehr im Browser geprüft.

## Offene Punkte

- Selbst testen, vor allem am echten Phone (Toolbar und Fenster auf kleinen Geräten, z. B. iPhone SE).
- Ältere Antworten aus dem `sessionStorage` ohne Zeitstempel zählen nicht fürs Radar-Limit im Frontend (der Server zählt richtig).
- Das Radar-Limit liegt im Arbeitsspeicher des Servers und gilt über Runden hinweg (eine neue Runde setzt es nicht zurück).
- Logo verkleinern (spart rund 350 KB beim ersten Laden): `sips --resampleWidth 900 frontend/src/assets/logo.png`
