import type { PoiGroup, PoiSummary } from '../../../shared/questions.ts';
import type { LngLat } from '../../../shared/socket-events.ts';
import { db } from '../db.ts';
import { distanceMeters, pointInArea, type AreaGeometry } from '../geo.ts';

// Lesezugriff auf die Geodaten-Tabellen (database/migrations). Haltestellen und Parks hat
// 002_pois.sql entfernt; Haltestellen kommen später als pois mit eigener source.
// Diese Funktionen sind die Schnittstelle zwischen Datenimport (database/seeds) und Fragen
// (backend/src/questions): Fragen lesen nur hierüber, nie direkt per SQL.
//
// Flächen sind statisch und werden beim ersten Zugriff einmal geparst; nach einem Import
// im laufenden Backend clearGeodataCache() aufrufen.

export interface District {
  id: number;
  number: number;
  name: string;
  geometry: AreaGeometry;
}

export interface Poi {
  id: number;
  source: string;
  /** z. B. 'museum', 'cafe', 'school' */
  category: string;
  categoryGroup: PoiGroup;
  name: string;
  brand: string | null;
  tags: Record<string, string>;
  position: LngLat;
}

let districtCache: District[] | null = null;

export function clearGeodataCache(): void {
  districtCache = null;
}

function parseGeometry(geojson: unknown): AreaGeometry {
  const parsed = JSON.parse(String(geojson)) as { type?: string; geometry?: AreaGeometry };
  // Erlaubt sowohl eine reine Geometrie als auch ein Feature
  const geometry = parsed.type === 'Feature' ? parsed.geometry : (parsed as AreaGeometry);
  if (geometry?.type !== 'Polygon' && geometry?.type !== 'MultiPolygon') {
    throw new Error(`Fläche ist kein Polygon: ${String(geojson).slice(0, 80)}`);
  }
  return geometry;
}

/** Grobe Vorauswahl per Bounding Box, damit SQLite den Index (lat, lng) nutzen kann */
function boundingBox({ lat, lng }: LngLat, radiusMeters: number) {
  const deltaLat = radiusMeters / 111_320;
  const deltaLng = radiusMeters / (111_320 * Math.cos((lat * Math.PI) / 180));
  return { minLat: lat - deltaLat, maxLat: lat + deltaLat, minLng: lng - deltaLng, maxLng: lng + deltaLng };
}

// ---------------------------------------------------------------------------
// Bezirke
// ---------------------------------------------------------------------------

export function listDistricts(): District[] {
  districtCache ??= db
    .prepare('SELECT id, number, name, geojson FROM districts ORDER BY number')
    .all()
    .map((row) => ({
      id: Number(row.id),
      number: Number(row.number),
      name: String(row.name),
      geometry: parseGeometry(row.geojson),
    }));
  return districtCache;
}

/** Bezirk, in dem der Punkt liegt; null außerhalb von Wien */
export function findDistrictAt(point: LngLat): District | null {
  return listDistricts().find((district) => pointInArea(point, district.geometry)) ?? null;
}

// ---------------------------------------------------------------------------
// POIs (Sehenswürdigkeiten, historische Orte, Schulen, Gastronomie)
// ---------------------------------------------------------------------------

const toPoi = (row: Record<string, unknown>): Poi => ({
  id: Number(row.id),
  source: String(row.source),
  category: String(row.category),
  categoryGroup: String(row.category_group) as PoiGroup,
  name: String(row.name),
  brand: row.brand === null ? null : String(row.brand),
  tags: JSON.parse(String(row.tags)) as Record<string, string>,
  position: { lat: Number(row.lat), lng: Number(row.lng) },
});

export function listPoiCategories(): string[] {
  return db
    .prepare('SELECT DISTINCT category FROM pois ORDER BY category')
    .all()
    .map((row) => String(row.category));
}

/** POIs einer Kategorie im Umkreis, nach Abstand sortiert */
export function findPoisWithin(point: LngLat, radiusMeters: number, category: string): Poi[] {
  const box = boundingBox(point, radiusMeters);
  return db
    .prepare('SELECT * FROM pois WHERE category = ? AND lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?')
    .all(category, box.minLat, box.maxLat, box.minLng, box.maxLng)
    .map(toPoi)
    .map((poi) => ({ poi, distance: distanceMeters(point, poi.position) }))
    .filter(({ distance }) => distance <= radiusMeters)
    .sort((a, b) => a.distance - b.distance)
    .map(({ poi }) => poi);
}

export function getPoi(id: number): Poi | null {
  const row = db.prepare('SELECT * FROM pois WHERE id = ?').get(id);
  return row ? toPoi(row) : null;
}

/** Escaped die Platzhalter von LIKE, damit „100%“ oder „_“ wörtlich gesucht werden */
const likeEscape = (text: string) => text.replace(/[\\%_]/g, (char) => `\\${char}`);

/** POIs, deren Name den Suchbegriff enthält; Treffer am Namensanfang zuerst, dann alphabetisch */
export function searchPois(query: string, categoryGroup?: PoiGroup, limit = 20): Poi[] {
  const escaped = likeEscape(query);
  return db
    .prepare(
      `SELECT * FROM pois
       WHERE name LIKE ? ESCAPE '\\' AND (? IS NULL OR category_group = ?)
       ORDER BY name NOT LIKE ? ESCAPE '\\', name, id
       LIMIT ?`,
    )
    .all(`%${escaped}%`, categoryGroup ?? null, categoryGroup ?? null, `${escaped}%`, limit)
    .map(toPoi);
}

export function summarizePoi(poi: Poi): PoiSummary {
  return {
    id: poi.id,
    name: poi.name,
    category: poi.category,
    categoryGroup: poi.categoryGroup,
    street: poi.tags['addr:street'] ?? null,
    // Haltestellen-Import speichert Listen mit ';' getrennt
    lines: poi.tags.lines ? poi.tags.lines.split(';').filter(Boolean) : [],
    position: poi.position,
  };
}
