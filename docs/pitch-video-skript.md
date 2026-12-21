# Pitch-Video „Wo (b)ist?“: Skript ab dem Hauptteil

Das Skript beginnt nach der Einleitung und deckt die Punkte aus der Kursangabe ab: Problem und Zielgruppe, Produktidee und Mehrwert, Produktdemonstration, Real-Time Multi-User, Open Data, technische Umsetzung. Es ist auf etwa 5 Minuten ausgelegt.

Sprecher: Philipp, David, Fabian, Timmy.

| Abschnitt                   | Person                                 | Dauer |
| --------------------------- | -------------------------------------- | ----- |
| 1. Problem und Zielgruppe   | Philipp                                | ~0:40 |
| 2. Produktidee und Mehrwert | David                                  | ~0:40 |
| 3. Demo und Echtzeit        | Fabian (Philipp und David spielen mit) | ~1:50 |
| 4. Open Data                | Timmy                                  | ~0:50 |
| 5. Technische Umsetzung     | Timmy                                  | ~0:50 |
| 6. Abschluss                | alle                                   | ~0:10 |

---

## 1. Problem und Zielgruppe (Philipp, ~0:40)

*Bild: Philipp vor der Kamera, Schnitte auf Wiener Straßenszenen.*

**Philipp:** Viele von uns wohnen seit Jahren in Wien und kennen trotzdem nur den eigenen Bezirk, den Weg zur FH und ein paar Lokale. Und wenn wir gemeinsam online spielen, hat das Spiel mit unserer Stadt nichts zu tun.

Unsere Zielgruppe sind Studierende, Freundesgruppen, Schulklassen und Wien-Neulinge, also alle, die gemeinsam spielen und dabei ihre Stadt kennenlernen wollen. Unsere Frage war: Was wäre, wenn ganz Wien das Spielfeld für ein Versteckspiel wäre?

---

## 2. Produktidee und Mehrwert (David, ~0:40)

*Bild: David vor der Kamera, danach die App mit der 3D-Karte von Wien.*

**David:** Das ist „Wo (b)ist?“: ein Multiplayer-Versteckspiel in Echtzeit auf der Karte von Wien. Alle verstecken sich irgendwo in der Stadt und suchen dann die anderen. Jeder falsche Tipp kostet eines von drei Leben. Deshalb stellt man geografische Fragen, zum Beispiel: „Ist ein Versteck im Umkreis von 500 Metern um den Karlsplatz?“

Das Besondere: Die App beantwortet die Fragen automatisch aus offenen Daten der Stadt, also objektiv, sofort und ohne Schummeln. So wird aus dem Versteckspiel ein Strategiespiel, und nebenbei lernt man Wien kennen.

---

## 3. Produktdemonstration mit Echtzeit (Fabian führt, Philipp und David spielen mit, ~1:50)

*Aufnahme: drei Browserfenster im Splitscreen, damit man die Echtzeit sieht.*

**Fabian:** Wir spielen eine Runde zu dritt. Ich lege eine Lobby an.

*Bild: Die Lobby erscheint sofort bei Philipp und David. Beide treten bei, bei Fabian tauchen sie im Warteraum auf.*

**Fabian:** Die Lobby erscheint bei den anderen sofort, und wer beitritt, steht im selben Moment in meinem Warteraum. Ich starte das Spiel, und die Phase wechselt bei allen gleichzeitig.

*Bild: Phase „Verstecken“. Fabian setzt das Versteck in den Augarten, ein Versuch außerhalb Wiens wird abgelehnt.*

**Fabian:** Ich setze mein Versteck in den Augarten. Außerhalb von Wien geht das nicht, der Server lehnt es ab. Sobald alle versteckt sind, beginnt die Suche.

*Bild: Radar-Frage 1 km, Antwort „Nein“.*

**Fabian:** Ich frage mit dem Radar: Ist ein Versteck im Umkreis von einem Kilometer? Nein, diesen Bereich schließe ich aus.

*Bild: Ortssuche „Karlsplatz“, Haltestelle mit U1, U2, U4, Karte fliegt hin. Antwort „Ja“.*

**Fabian:** Jetzt suche ich einen Ort, die Station Karlsplatz. Ist ein Versteck innerhalb von 500 Metern? Ja! Die Antworten sehe übrigens nur ich.

*Bild: Fehltipp, ein Herz weniger. Dann Treffer: Bei David erscheint „Du wurdest gefunden“, bei Philipp die Meldung.*

**Fabian:** Mein erster Tipp ist daneben, ein Leben weg. Der zweite trifft. David und Philipp sehen das im selben Moment, und meine Leben sind wieder voll.

---

## 4. Open Data (Timmy, ~0:50)

*Bild: Einblendungen von data.gv.at, Wiener Linien, OpenStreetMap und einer Karte mit POI-Punkten.*

**Timmy:** Die Fragen funktionieren nur dank offener Daten. Von Open Data Wien kommt die Stadtgrenze: Sie graut alles außerhalb aus, und der Server prüft damit Verstecke und Tipps. Dazu kommen rund 1 800 Haltestellen der Wiener Linien mit ihren Linien und rund 7 700 Orte aus OpenStreetMap: Sehenswürdigkeiten, Lokale, Schulen, bis zum Würstelstand. Die 3D-Gebäude kommen von OpenFreeMap.

Dadurch sind die Antworten objektiv, und das Spiel findet an echten Orten statt. Neue Fragen, etwa zu Bezirken oder Parks, brauchen nur einen weiteren Datensatz.

---

## 5. Technische Umsetzung (Timmy, ~0:50)

*Bild: Architekturdiagramm Browser → nginx → Node-Backend → SQLite, Socket.IO in beide Richtungen.*

**Timmy:** Alles ist in TypeScript geschrieben: React und MapLibre im Frontend, Node.js mit Express, Socket.IO und SQLite im Backend. Frontend und Backend teilen sich die Typen aller Echtzeit-Events, und jeder Fragentyp ist ein eigenes Modul. So konnten wir zu viert parallel arbeiten.

Die größte Herausforderung war Fairness: Verstecke verlassen nie den Server, alle Antworten werden dort berechnet. Außerdem soll ein kurzer Verbindungsabbruch am Handy niemanden aus dem Spiel werfen. Ein geheimes Token pro Tab bringt einen nach dem Neuladen zurück ins Spiel. Getestet wird automatisiert, ausgeliefert mit Docker.

---

## 6. Abschluss (alle, ~0:10)

**Philipp:** „Wo (b)ist?“: ganz Wien als Spielfeld.
**David:** Echte Daten, echte Orte,
**Fabian:** in Echtzeit mit deinen Freund*innen.
**Timmy:** Also …
**Alle:** … wo bist du?

---

## Vor der Aufnahme prüfen

- Das Skript beschreibt den Stand vom 2026-12-21. Accounts mit Leaderboard, der Real-Life-Modus mit GPS und Fragen zu Bezirken oder Parks fehlen noch. Bezirke und Parks kommen deshalb nur im Ausblick vor, Accounts und GPS-Modus gar nicht.
- Die Zahlen stammen aus den Session-Protokollen: 3 Leben, ca. 1 800 Haltestellen, 7 701 POIs. Kurz nachprüfen, ob sie noch stimmen.
- Die Radien müssen zur App passen: Radar 250 m / 500 m / 1 km, Ortsfrage 200 m / 500 m / 1 km.
