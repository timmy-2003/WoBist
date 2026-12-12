# Session 2026-12-12 – Lobby aufgeräumt, mobile Spielansicht

Philipp Huber mit Claude Code (Claude Opus 5.5). Branch `feature/ui-aufraeumen`, aufbauend auf `main` (c1761c4, nach PR #9).

## Verlauf

> In der Lobby-Ansicht: Lösche alle Badges „Offen für dich“, „Spiel läuft“ und „drei Lobbys verfügbar“. Lösche auch „Ein Versteck. Clevere Fragen. Ganz Wien …“. Das „verbunden“-Badge rechts oben benötigen wir auch nicht.

- `LobbyList.tsx`: Status-Badge pro Lobby, Anzahl verfügbarer Lobbies und Fußzeile entfernt. Ob eine Lobby läuft, zeigt weiterhin der Button („Bereits gestartet“).
- `App.tsx`: Verbindungs-Badge im Header entfernt. Ohne Verbindung zeigt die Lobby-Liste weiterhin „Verbindung wird hergestellt …“.
- CSS dazu entfernt (`.lobby-state`, `.lobby-footer-note`, `.header-info`, `.connection-dot`). `.lobby-count` bleibt, der Warteraum nutzt es („2 dabei“).

> In der Spielansicht auf Phones: Haupt-Karte (Fragen und Versteckoptionen) über die ganze Breite, die anderen Icons (Standort, 3D, Zoom) nach rechts oben. Und die Kartenansicht geht am Phone nicht über den ganzen Bildschirm, sondern endet oben und unten (weißer Balken).

- Bis 650 px Breite: Aktions-Panel unten über die volle Breite. Werkzeuge („Ganz Wien ansehen“, 2D/3D) und Zoom stehen rechts oben untereinander unter der Kopfzeile. Das Panel ist höchstens so hoch, dass es bei ca. 280 px unter den Werkzeugen endet.
- Weiße Balken: `index.html` hatte kein `viewport-fit=cover`, und der Seitenhintergrund war weiß. Safari zeigte daher an Statusleiste und Browserleiste weiß. Jetzt reicht die Seite bis an den Rand, im Spiel ist der Hintergrund in Kartenfarbe, und Kopfzeile, Panel, Werkzeuge und Quellenangabe rücken mit `env(safe-area-inset-*)` aus Notch und Home-Leiste heraus. Lobby-Seiten bekommen dieselben Abstände als Padding.

> Bei den Radar-Fragen wäre es noch gut, wenn man 250 m auswählen kann. Bei „Dein Stadtspiel“ kannst du die Option „Ganz Wien ansehen“ entfernen. Bitte entferne auch noch das Icon „Aktuellen Standort aktualisieren“ (das Kompass-Symbol).

- Radar: 250 m als kleinster Radius (`shared/questions.ts`, Backend- und Frontend-Liste, Test in `game.test.ts`).
- „Ganz Wien ansehen“ entfernt, im Menü und als Button rechts oben. Das „Kompass-Symbol“ war dieser Button (Kreis mit Fadenkreuz); einen eigenen Standort-Button gibt es nicht. Funktion `showOverview`, Icon `target` und CSS `.map-drawer-action--primary` sind mit entfernt.
- Mobil stehen rechts oben nur noch 2D/3D und Zoom; Zoom und Obergrenze des Panels sind entsprechend nach oben gerückt.

## Stand

Geprüft nach dem Aktualisieren auf `main` mit PR #9: `npm run typecheck`, `npm test` (16 Tests, inklusive Radar 250 m) und `npm run build` ohne Fehler. **Nicht auf einem Gerät oder im Browser getestet**; die weißen Balken sind eine Diagnose aus dem Code, nicht am Gerät bestätigt.

## Offene Punkte


- Auf iPhone (Safari) und Android (Chrome) prüfen: Karte bis an den Rand, nichts unter Notch oder Home-Leiste, Panel überdeckt die Zoom-Buttons nicht, auch auf kleinen Geräten (iPhone SE).
- Fehler „Die Karte konnte nicht vollständig geladen werden“ auf 2 von 4 Geräten: Verdacht ist, dass `GameMap.tsx` jeden einzelnen Ladefehler (Kachel, Schrift) als Ausfall anzeigt. Vorschlag: Meldung nur, wenn die Karte gar nicht lädt, und den Fehlertext anzeigen. Noch nicht umgesetzt, Rückmeldung zu den Geräten offen.
