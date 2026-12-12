-- POIs aus allen Quellen in einer Tabelle (OSM/Overpass, später z. B. Haltestellen).
-- stations und parks werden vorerst nicht gebraucht; Haltestellen kommen als pois mit eigener source.
-- Alle drei Tabellen sind zu diesem Zeitpunkt leer.

DROP TABLE stations;
DROP TABLE parks;
DROP TABLE pois;

CREATE TABLE pois (
    id             INTEGER PRIMARY KEY,
    source         TEXT    NOT NULL,                     -- 'osm', später z. B. 'wiener_linien'
    osm_type       TEXT    CHECK (osm_type IN ('node', 'way', 'relation')),
    osm_id         INTEGER,
    external_id    TEXT,                                 -- ID in Nicht-OSM-Quellen
    category       TEXT    NOT NULL,                     -- z. B. 'museum', 'cafe', 'school'
    category_group TEXT    NOT NULL,                     -- 'sight', 'historic', 'food', 'school', später 'transport'
    name           TEXT    NOT NULL,
    brand          TEXT,                                 -- OSM-Tag brand, z. B. 'McDonald''s'
    tags           TEXT    NOT NULL DEFAULT '{}',        -- alle OSM-Tags als JSON
    lat            REAL    NOT NULL,
    lng            REAL    NOT NULL,
    imported_at    TEXT    NOT NULL DEFAULT (datetime('now')),
    CHECK ((source = 'osm') = (osm_type IS NOT NULL AND osm_id IS NOT NULL)),
    CHECK (source = 'osm' OR external_id IS NOT NULL),
    UNIQUE (osm_type, osm_id),
    UNIQUE (source, external_id)
);

CREATE INDEX pois_lat_lng_idx          ON pois (lat, lng);
CREATE INDEX pois_category_lat_lng_idx ON pois (category, lat, lng);
CREATE INDEX pois_category_group_idx   ON pois (category_group);
CREATE INDEX pois_brand_idx            ON pois (brand);

-- Bereits geladene Seed-Dateien (database/seeds) mit Prüfsumme
CREATE TABLE seed_runs (
    name       TEXT PRIMARY KEY,
    checksum   TEXT NOT NULL,
    applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);
