# Session 2026-12-12 – Erste POI-Frage „Ort im Umkreis“

Philipp Huber mit Claude Code (Claude Opus 5.5). Branch `feature/poi-umkreis-frage`. Baut auf [2026-12-12-osm-pois.md](2026-12-12-osm-pois.md) auf.

## Verlauf

> Nun haben wir auch die Datenbank mit den POIs angelegt. Kannst du nun einige Fragenschablonen machen, starten wir mit einer Fragenschablone, wo wir dann aus den POIs etwas auswählen können. Mit welcher Frage möchtest du beginnen?

Vorschlag und umgesetzt: **„Liegt ein Versteck innerhalb von 200 m / 500 m / 1 km um [Ort]?“**. Sie steht so im README („Ist im Umkreis von X Metern die Kirche/…/Würstelstand X?“), entspricht dem MVP aus der POI-Session (Fragen zu einem konkreten POI) und passt zur „ein Versteck“-Logik.

> Passt so

### `main` war nach dem Merge der POI-Arbeit kaputt

- `test/setup.ts` importierte `migrate` aus `db.ts`; die Funktion liegt jetzt in `migrate.ts` und bekommt die Datenbank als Parameter. Typecheck und alle Tests schlugen fehl.
- `geodata/index.ts` fragte die Tabellen `stations` und `parks` ab, die `002_pois.sql` löscht. Die Funktionen für Parks und Haltestellen und ihre Tests sind entfernt, der Typ `Poi` passt jetzt zur neuen Tabelle (`categoryGroup`, `brand`, `name` immer gesetzt).

### Meldung bei einem Fehltipp

> Wenn man einen Tipp abgibt, soll in der Meldung darunter kein grünes Hakerl daneben stehen, wenn der Tipp falsch ist. Das ist etwas verwirrend.

Jede Meldung ohne Fehler bekam den grünen Erfolgs-Stil. Jetzt hat die Meldung in `GameScreen.tsx` einen Ton: Treffer grün mit Haken, Fehltipp neutral mit „i“ (auch beim Ausscheiden durch 0 Leben), Fehler rot mit „!“.

## Entscheidungen

| Thema | Entscheidung | Grund |
|---|---|---|
| Auswählbare Orte | alle 7 701 POIs, Filter nach Gruppe (Sehenswürdigkeiten, Historisch, Schulen, Gastronomie) | Der „Würstelstand“ aus dem README liegt in der Gastronomie |
| Auswahl | Suchfeld mit Treffern beim Tippen, Treffer mit Kategorie und Straße; gewählter Ort samt Umkreis als Vorschau auf der Karte, die Karte fliegt hin | Gleichnamige Orte (55× McDonald's) unterscheiden; etwa ein Drittel der POIs hat keine Straße, die Karte zeigt dann den Ort |
| Radien | 200 m, 500 m, 1 km | Um einen konkreten Ort passen kleinere Radien als beim Radar (500 m bis 5 km) |
| Suche | REST `GET /api/pois?q=…&group=…`, ab 2 Zeichen, höchstens 20 Treffer, Namensanfang zuerst | Liste ist kein Spielzustand, daher REST statt Socket |
| Frage | `{ type: 'poiRadius', poiId, radiusMeters }`; Antwort enthält den POI als `PoiSummary` | Die Antwort ist ohne zweite Anfrage darstellbar |
| Vorschau | neues `onPreview()` in `QuestionFormProps`; `GameMap` hat `focus` zum Hinfliegen | Wiederverwendbar für weitere Fragen mit Ortsauswahl |

## Was geändert wurde

- `shared/questions.ts`: `PoiGroup`, `PoiSummary`, `PoiRadiusQuestion`/`PoiRadiusAnswer`.
- `backend/src/geodata/index.ts`: `getPoi`, `searchPois`, `summarizePoi`; Parks und Haltestellen entfernt.
- `backend/src/questions/poi-radius.ts`, Registrierung in `questions/index.ts`.
- `backend/src/routes/pois.ts`, Registrierung in `routes/index.ts`.
- `frontend/src/questions/poi-radius.tsx` und `.css`, Registrierung in `questions/index.ts`.
- `frontend/src/questions/types.ts` (`onPreview`), `GameScreen.tsx` (Vorschau), `GameMap.tsx` (Marker `poi`, Fläche `preview`, `focus`), `MapMarkers.css`.
- Tests: `geodata.test.ts` auf das neue Schema umgeschrieben (Suche, Platzhalter `%`/`_`, Zusammenfassung), neu `poi-radius.test.ts` (Antwort, eigenes Versteck zählt nicht, ungültige Eingaben) und `pois-route.test.ts` (HTTP).
- `CLAUDE.md`: Architektur und Erweiterungspunkt ergänzt.

## Stand

Geprüft: `npm run typecheck`, `npm test` (16 Tests) und `npm run build` ohne Fehler; nach der Änderung an der Tipp-Meldung Typecheck und Build erneut. Die Suche wurde gegen eine Kopie der echten Datenbank ausprobiert („central“, „würstel“, „mcdonald“, „stephan“, „schönbrunn“). Im Browser nicht getestet.

## Offene Punkte

- **Höchstens 20 Treffer:** Bei 55 McDonald's sind nicht alle erreichbar, und nach Straße kann man nicht suchen. Abhilfe: Straße mitsuchen oder Orte auf der Karte antippen.
- **Groß-/Kleinschreibung bei Umlauten:** SQLite `LIKE` ignoriert sie nur für ASCII; „café“ findet „Café“, „ÖBB“ aber nicht „öbb“.
- **Kategorie-Fehler in den Daten:** „Café Central“ ist in OSM als `attraction` erfasst und steht daher unter Sehenswürdigkeiten, nicht unter Gastronomie.
- **Bezirkstabelle ist leer:** Bezirk als Unterscheidung im Label und die Bezirksfragen brauchen erst einen Import.
- **Weitere POI-Fragen:** z. B. „Ist das nächstgelegene Museum eines Verstecks dasselbe wie bei mir?“ (README: relative Fragen) oder Fragen nach Ketten über `brand`.
