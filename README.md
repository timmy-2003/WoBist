# WoBist
Project for the Web Engineering Hackathon in SDE27

https://studfhcampuswienac-my.sharepoint.com/:w:/g/personal/david_rabensteiner_stud_hcw_ac_at/cQq4taelIEQQTqeGdVnXkCiiEgUD-IKSBsTbKkSeKyVm50d56A

## Wo (b)ist? – Ein interaktives, geografisches Multiplayer-Versteckspiel

„Wo (b)ist?“ ist ein interaktives Multiplayer-Spiel, das das klassische Versteckspiel mit geografischen Daten, strategischem Denken und Echtzeit-Multi-User-Funktionalitäten verbindet.

Zu Beginn einer Spielrunde wird ein geografisches Spielgebiet festgelegt. Spieler*innen können über ihre Accounts einer gemeinsamen Lobby beitreten und anschließend das Spiel starten.

### Spielmodi

Das Spiel bietet zwei unterschiedliche Spielmodi:

- **Virtueller Modus:** Die Spieler*innen wählen einen beliebigen Versteckpunkt innerhalb des festgelegten Spielgebiets aus, ohne sich physisch an diesem Ort befinden zu müssen. Andere Verstecke werden durch Standort-Tipps auf der Karte gefunden.
- **Real-Life-Modus:** Die reale Umgebung wird zum Spielfeld. Die Spieler*innen begeben sich zu einem selbst gewählten Ort und speichern ihre GPS-Position als persönliches Versteck. Anschließend können sie diesen Standort wieder verlassen, um andere Verstecke zu suchen. Um ein Versteck einzunehmen, müssen sie sich physisch innerhalb eines festgelegten Radius um den gespeicherten Standort befinden – ähnlich wie bei Pokémon GO.

### Spielablauf

Um die Verstecke der anderen Spieler*innen herauszufinden, können gezielte geografische Fragen gestellt werden. Diese werden mithilfe von APIs und geografischen Daten automatisiert beantwortet. Dabei dienen beispielsweise Haltestellen, Parks, Trinkbrunnen, Sehenswürdigkeiten oder Bezirksgrenzen als geografische Referenzpunkte. Durch die Antworten und die Visualisierung falscher Standort-Tipps auf der Karte können mögliche Verstecke zunehmend eingegrenzt werden.

Alle Spieler*innen verfügen zu Beginn über drei Leben. Bei jedem falschen Standort-Tipp (Guess) wird ein Leben abgezogen. Wird hingegen ein anderes Versteck erfolgreich gefunden, werden die eigenen Leben vollständig wiederhergestellt. Die gefundene Person scheidet aus der aktuellen Spielrunde aus.

Ziel des Spiels ist es, durch strategische Fragen und logisches Ausschlussverfahren andere Verstecke aufzuspüren und als letzte unentdeckte Person im Spiel zu verbleiben.

### Dashboard & Leaderboard

Zusätzlich gibt es ein spielübergreifendes Dashboard mit einem Punktesystem. Für jedes erfolgreich gefundene Versteck erhalten die Spieler*innen Punkte, die über mehrere Spielrunden hinweg gesammelt und im persönlichen Account gespeichert werden. Über ein globales Leaderboard können sie ihre Punktestände und bisherigen Erfolge miteinander vergleichen. Dadurch entsteht auch über einzelne Spielrunden hinaus ein langfristiger Wettbewerb.

## Techstack

MonoRepo

### Frontend

React

Libs:

- **MapLibre GL JS** – interaktive Kartendarstellung
- **basemap.at / OpenFreeMap** – Kartendaten

### Backend

Node.js mit Express und SQL

### Geodaten

Geodaten mit Overpass: https://overpass-turbo.eu/

```
[out:json][timeout:60];
area["name"="Wien"]["boundary"="administrative"]["admin_level"~"4|8"]->.wien;
(
  // Sehenswürdigkeiten & historische Orte
  nwr["tourism"~"^(attraction|museum|viewpoint)$"](area.wien);
  nwr["historic"~"^(monument|castle|palace|ruins|archaeological_site)$"](area.wien);

  node["railway"~"^(station)$"](area.wien);
);
out center;
```

Die Daten aus Overpass müssen …

## Fragentypen

| Datenquelle | Datensatz | Frage | Art | MVP |
|---|---|---|---|---|
| Open Data Wien | Bezirksgrenzen | Ist ein Versteck im Bezirk X? | absolut | ★ |
| Open Data Wien | Bezirksgrenzen | Liegt ein Versteck im selben Bezirk wie meins? | relativ | ★ |
| Open Data Wien | Parkanlagen | Ist ein nächster Park eines Verstecks derselbe wie meiner? | relativ | ★ |
| Open Data Wien | Parkanlagen | Liegt ein Versteck in einem Park? | absolut | |
| Open Data Wien | Spielplätze, Hundezonen, WCs | Gibt es in 300 m um dein Versteck einen Spielplatz? | absolut | |
| Open Data Wien | Gewässer | Liegt dein Versteck nördlich der Donau? | absolut | |
| Open Data Wien | Baumkataster | Stehen in 100 m um dein Versteck mehr als 50 Bäume? | absolut | |
| Wiener Linien | Haltestellen | Liegt in 200 m um dich die Station X? | absolut | ★ |
| Mobilitätsdaten Österreich | GTFS-Fahrpläne | Liegt in 500 m um dich eine S-Bahn-/ÖBB-Station? | absolut | |
| OpenStreetMap | Kirchen, Supermärkte, Museen, Würstelstände | Ist im Umkreis von X Metern die Kirche/Supermarkt/Museum/Würstelstand X? | absolut | |
| – (nur Koordinaten) | – | Bist du innerhalb von 500 m / 1 / 2 / 5 km von mir? (Radar) | relativ | ★ |
| – (nur Koordinaten) | – | Ist dein Versteck näher an Punkt A oder B? (Thermometer) | absolut | ★ |
