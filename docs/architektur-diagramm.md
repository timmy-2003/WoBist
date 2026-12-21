# Architekturdiagramm „Wo (b)ist?“ (Deployment View)

Für das Pitch-Video (Abschnitt 5, technische Umsetzung). Rendern z. B. mit https://mermaid.live oder direkt in GitHub.

```mermaid
flowchart LR
    Browser["<b>Browser</b><br/>React SPA<br/>MapLibre GL"]

    subgraph Docker["Docker Compose"]
        Nginx["<b>frontend</b><br/>nginx :80"]
        Node["<b>backend</b><br/>Node.js :3000<br/>Express + Socket.IO"]
        DB[("<b>SQLite</b><br/>Volume db-data")]
    end

    Tiles["<b>OpenFreeMap</b><br/>Vector Tiles"]

    Browser -->|"HTTP :8080<br/>statische Dateien"| Nginx
    Browser -->|"HTTP REST<br/>/api"| Nginx
    Browser <-->|"WebSocket<br/>/socket.io"| Nginx
    Nginx -->|"HTTP Proxy<br/>/api"| Node
    Nginx <-->|"WebSocket Proxy<br/>/socket.io"| Node
    Node -->|"node:sqlite<br/>Datei-Zugriff"| DB
    Browser -->|"HTTPS"| Tiles
```
