# Radarvorschau und fortlaufendes Thermometer

- Ausgangspunkt: aktueller Stand auf main, einschließlich neuer Fragen-Toolbar und POI-Vorschau.
- Radar zeigt vor dem Absenden den gewählten Radius um die eigene Suchposition. Beim Verschieben des eigenen Markers wandert die Vorschau mit; Schließen entfernt sie.
- Korrektur: Oben steht nur die Anleitung für A/B; die Antwort erscheint wie zuvor im unteren Menü, auch während der nächsten Auswahl.
- Thermometer beginnt beim Öffnen direkt mit A/B. Nach der Antwort startet das nächste Paar; die letzte Antwort bleibt im unteren Ergebnismenü sichtbar.
- Abbrechen, Werkzeugwechsel, Verschieben der eigenen Position und Verlassen beenden die laufende Thermometerauswahl. Bereits laufende Antworten öffnen kein anderes Werkzeug um.
- Keine neuen Abhängigkeiten, kein Commit oder Push.
- Prüfung: Typecheck und Frontend-Build erfolgreich. Vite meldet weiterhin große Bundles. Kein interaktiver Spieltest: vorheriger Browser-Testtab ist nicht mehr verfügbar.
