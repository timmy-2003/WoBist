-- Initiales Schema für Wo (b)ist? (SQLite)
-- Punkte werden als lat/lng (WGS84) gespeichert, Flächen als GeoJSON-Text.
-- Geo-Berechnungen (Distanz, Punkt-in-Polygon) passieren im Backend.

-- ---------------------------------------------------------------------------
-- Accounts & Leaderboard
-- ---------------------------------------------------------------------------

CREATE TABLE users (
    id            INTEGER PRIMARY KEY,
    username      TEXT    NOT NULL UNIQUE,
    email         TEXT    NOT NULL UNIQUE,
    password_hash TEXT    NOT NULL,
    total_points  INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ---------------------------------------------------------------------------
-- Spielrunden
-- ---------------------------------------------------------------------------

CREATE TABLE games (
    id             INTEGER PRIMARY KEY,
    code           TEXT    NOT NULL UNIQUE,              -- Lobby-Code zum Beitreten
    mode           TEXT    NOT NULL DEFAULT 'virtual'
                   CHECK (mode IN ('virtual', 'real_life')),
    status         TEXT    NOT NULL DEFAULT 'lobby'
                   CHECK (status IN ('lobby', 'hiding', 'running', 'finished')),
    area_geojson   TEXT,                                 -- festgelegtes Spielgebiet
    capture_radius INTEGER NOT NULL DEFAULT 50,          -- Radius in m (Real-Life-Modus)
    host_id        INTEGER REFERENCES users (id),
    winner_id      INTEGER REFERENCES users (id),
    created_at     TEXT    NOT NULL DEFAULT (datetime('now')),
    started_at     TEXT,
    finished_at    TEXT
);

CREATE TABLE game_players (
    game_id    INTEGER NOT NULL REFERENCES games (id) ON DELETE CASCADE,
    user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    hiding_lat REAL,                                     -- Versteck
    hiding_lng REAL,
    lives      INTEGER NOT NULL DEFAULT 3,
    found_by   INTEGER REFERENCES users (id),            -- gesetzt = ausgeschieden
    found_at   TEXT,
    joined_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (game_id, user_id)
);

-- Standort-Tipps (Guesses); falsche Tipps werden auf der Karte visualisiert
CREATE TABLE guesses (
    id         INTEGER PRIMARY KEY,
    game_id    INTEGER NOT NULL REFERENCES games (id) ON DELETE CASCADE,
    guesser_id INTEGER NOT NULL REFERENCES users (id),
    target_id  INTEGER NOT NULL REFERENCES users (id),
    lat        REAL    NOT NULL,
    lng        REAL    NOT NULL,
    is_correct INTEGER NOT NULL CHECK (is_correct IN (0, 1)),
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Gestellte Fragen inkl. automatisch berechneter Antwort
CREATE TABLE questions (
    id         INTEGER PRIMARY KEY,
    game_id    INTEGER NOT NULL REFERENCES games (id) ON DELETE CASCADE,
    asker_id   INTEGER NOT NULL REFERENCES users (id),
    target_id  INTEGER NOT NULL REFERENCES users (id),
    type       TEXT    NOT NULL,                         -- z. B. 'district', 'radar', 'thermometer'
    params     TEXT    NOT NULL DEFAULT '{}',            -- JSON
    answer     TEXT,                                     -- JSON
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- ---------------------------------------------------------------------------
-- Geodaten (Referenzpunkte für die Fragen)
-- ---------------------------------------------------------------------------

-- Bezirksgrenzen (Open Data Wien)
CREATE TABLE districts (
    id      INTEGER PRIMARY KEY,
    number  INTEGER NOT NULL UNIQUE,
    name    TEXT    NOT NULL,
    geojson TEXT    NOT NULL
);

-- Parkanlagen (Open Data Wien)
CREATE TABLE parks (
    id      INTEGER PRIMARY KEY,
    name    TEXT,
    geojson TEXT NOT NULL
);

-- Haltestellen (Wiener Linien / GTFS)
CREATE TABLE stations (
    id          INTEGER PRIMARY KEY,
    external_id TEXT,
    name        TEXT NOT NULL,
    type        TEXT,                                    -- z. B. 'ubahn', 'tram', 'bus', 'sbahn'
    lat         REAL NOT NULL,
    lng         REAL NOT NULL
);

-- Sonstige POIs (OpenStreetMap / Overpass, Open Data Wien)
CREATE TABLE pois (
    id          INTEGER PRIMARY KEY,
    source      TEXT NOT NULL,                           -- 'osm', 'ogd_wien', ...
    external_id TEXT,
    category    TEXT NOT NULL,                           -- z. B. 'museum', 'church', 'playground'
    name        TEXT,
    tags        TEXT NOT NULL DEFAULT '{}',              -- JSON
    lat         REAL NOT NULL,
    lng         REAL NOT NULL,
    UNIQUE (source, external_id)
);

CREATE INDEX stations_lat_lng_idx ON stations (lat, lng);
CREATE INDEX pois_lat_lng_idx     ON pois (lat, lng);
CREATE INDEX pois_category_idx    ON pois (category);
