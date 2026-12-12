# Session 2026-12-12 – Rundenablauf

Fabian Gerö mit Claude Code (Claude Opus 5.5). Fortsetzung von [2026-12-12-lobbies.md](2026-12-12-lobbies.md) und dem Positions-Sync (PR #2).

## Verlauf

> Verschaffe dir einen Überblick über das Projekt und den bisherigen Implementierungen. Wie würdest du als nächstes fortfahren?

Vorschlag: zuerst eine Runde von Anfang bis Ende spielbar machen (Phasen, Tipps auf ein Versteck mit Leben, Radar/Thermometer), die Geodaten parallel importieren, Accounts danach.

> Beginne mit dem Rundenablauf

## Ablauf einer Runde

```
waiting ──game:start──▶ hiding ──alle haben ein Versteck──▶ running ──nur noch 1 unentdeckt──▶ finished
   ▲                                                                                              │
   └────────────────────────────────────── game:restart ─────────────────────────────────────────┘
```

| Phase | Was geht |
|---|---|
| `waiting` | Beitreten, Verlassen, Starten |
| `hiding` | Versteck setzen (einmal, nicht änderbar), Position setzen |
| `running` | Position setzen; später Fragen und Tipps auf ein Versteck |
| `finished` | Ergebnis ansehen, „Neue Runde“ (zurück in den Warteraum mit denselben Leuten) |

## Entscheidungen

| Thema | Entscheidung | Grund |
|---|---|---|
| Übergang Versteck- → Suchphase | automatisch, sobald alle ein Versteck haben | kein extra Klick nötig; ein Timer kann später dazukommen |
| Rundenende | in `running`, wenn höchstens eine Person nicht `eliminated` ist; sie ist `winnerId` | Spielregel „letzte unentdeckte Person gewinnt“ |
| Solo-Runden | enden nie (`playersAtStart > 1` nötig) | Starten allein soll zum Testen weiter möglich sein |
| Verstecke | pro Lobby in `hidingSpots` (vorher eine globale Map), beim Neustart geleert | sonst blieb das Versteck der letzten Runde gesperrt |
| Sichtbarkeit | Clients sehen nur `hasHidingSpot`, nie Koordinaten; `toState()` filtert intern | Fortschritt „2 von 3 versteckt“ anzeigen, ohne zu verraten wo |
| Beitreten | nur in `waiting` | laufende Runden bleiben geschlossen |
| Abgänge | wer geht, kann die Versteckphase beenden (alle Übrigen fertig) oder die Runde (nur noch eine Person) | sonst hängt eine Lobby fest |

## Neue/geänderte Socket-Events

| Richtung | Event | Änderung |
|---|---|---|
| Client → Server | `game:start` | jetzt `waiting` → `hiding` |
| Client → Server | `game:restart` | neu: `finished` → `waiting`, setzt Verstecke, Positionen und `eliminated` zurück |
| Client → Server | `player:setHidingSpot` | nur in `hiding`; sendet danach `lobby:update` an die Lobby |
| Server → Lobby | `lobby:update` | `Player` hat `hasHidingSpot` und `eliminated`, `LobbyState` hat `winnerId` |

## Stand

Geprüft: Typecheck und Build ohne Fehler. Ein Skript mit vier simulierten Clients hat den Ablauf gegen ein echtes Backend durchgespielt (Phasenwechsel, abgelehnte Aktionen in falscher Phase, Abgang in Versteck- und Suchphase, Gewinner, Neustart, Solo-Runde, leere Lobby wieder offen), alle 19 Prüfungen OK. Im Browser ist die Oberfläche nicht getestet.

`eliminated` wird noch von nichts gesetzt; eine Runde endet derzeit nur, wenn Leute gehen.

## Offene Punkte

- Tipps auf ein Versteck (`game:guess`), Leben, Ausscheiden → setzt `eliminated`.
- Optional: Timer für die Versteckphase.
- Am Rundenende alle Verstecke auf der Karte aufdecken.
