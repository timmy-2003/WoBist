# Aufgabe 5: Deployment, HTTPS und Mobile

Branch `feature/deployment` · keine Migration · Übersicht: [README.md](README.md)

## Ziel

Das Spiel läuft per `docker compose` auf einem Server, ist über HTTPS erreichbar (Voraussetzung für GPS im Real-Life-Modus) und ist am Handy angenehm bedienbar.

## Gehört dir

`docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `frontend/vite.config.ts`, `.dockerignore`, `frontend/src/index.css`, `frontend/index.html`.

## Aufgaben

1. **Docker prüfen:** `npm run docker:up` wurde laut Protokoll noch nie ausgeführt. Bauen, starten, eine Runde über http://localhost:8080 spielen, Fehler beheben. Prüfen: Läuft das Backend-Image mit Node 24 und Type Stripping? Werden `shared/` und `database/migrations/` (und später `database/seeds/` von Aufgabe 1) ins Image kopiert? Bleibt die DB im Volume erhalten? Kommen WebSockets durch nginx (`Upgrade`-Header)?
2. **HTTPS lokal:** Mit HTTPS im Dev-Server lässt sich GPS am Handy im LAN testen (z. B. `@vitejs/plugin-basic-ssl` hinter einem Schalter `npm run dev:https`, oder ein Tunnel wie `cloudflared`). Im README beschreiben, auch den Hinweis zur WLAN-Client-Isolation aus dem Protokoll vom 2026-12-12.
3. **HTTPS im Deployment:** Vorschlag Caddy als Reverse Proxy vor `frontend` mit automatischem Zertifikat (Domain per Umgebungsvariable), ohne Domain weiter Port 8080. Im README dokumentieren.
4. **Mobile-Layout:** Karte im Vollbild, Bedienfeld als einklappbares Panel unten (Bottom Sheet), Buttons mit mindestens 44 px Tippfläche, kein Zoomen beim Fokus auf Eingabefelder (iOS: Schriftgröße ≥ 16 px), `viewport-fit=cover` und Safe-Area-Abstände. Nur globale Stile und Layout. Komponenten-Stile anderer Aufgaben liegen in deren eigenen CSS-Dateien.
5. **Kleinigkeiten:** `backend/.env.example` anlegen (war im ersten Setup gesperrt), `fsevents`-Hinweis im README, Bundle-Größe (Warnung > 500 kB beim Build): MapLibre in einen eigenen Chunk.

## Fertig, wenn

- `docker compose up -d --build` startet ohne Fehler, eine Runde mit zwei Geräten funktioniert, DB überlebt `docker compose down && up`.
- Am Handy (oder in den Browser-Devtools mit iPhone-Größe) ist jede Aktion ohne Zoomen erreichbar.
- `npm run typecheck && npm test && npm run build` grün, Session-Protokoll in `sessions/`.
