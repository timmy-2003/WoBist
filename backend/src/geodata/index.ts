import type { LngLat } from '../../../shared/socket-events.ts';
import { db } from '../db.ts';
import { distanceMeters, pointInArea, type AreaGeometry } from '../geo.ts';

// Lesezugriff auf die Geodaten-Tabellen aus database/migrations/001_init.sql.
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

export interface Park {
  id: number;
  name: string | null;
  geometry: AreaGeometry;
}

export interface Station {
  id: number;
  externalId: string | null;
  name: string;
  /** z. B. 'ubahn', 'tram', 'bus', 'sbahn' */
  type: string | null;
  position: LngLat;
}

export interface Poi {
  id: number;
  source: string;
  category: string;
  name: string | null;
  tags: Record<string, string>;
  position: LngLat;
}

let districtCache: District[] | null = null;
let parkCache: Park[] | null = null;

export function clearGeodataCache(): void {
  districtCache = null;
  parkCache = null;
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
// Parks
// ---------------------------------------------------------------------------

export function listParks(): Park[] {
  parkCache ??= db
    .prepare('SELECT id, name, geojson FROM parks')
    .all()
    .map((row) => ({
      id: Number(row.id),
      name: row.name === null ? null : String(row.name),
      geometry: parseGeometry(row.geojson),
    }));
  return parkCache;
}

export function findParkAt(point: LngLat): Park | null {
  return listParks().find((park) => pointInArea(point, park.geometry)) ?? null;
}

/** Abstand zum Rand einer Fläche, angenähert über den nächsten Eckpunkt; 0, wenn der Punkt darin liegt */
export function distanceToAreaMeters(point: LngLat, area: AreaGeometry): number {
  if (pointInArea(point, area)) return 0;
  const rings = area.type === 'Polygon' ? area.coordinates : area.coordinates.flat();
  let nearest = Infinity;
  for (const ring of rings) {
    for (const [lng, lat] of ring) nearest = Math.min(nearest, distanceMeters(point, { lng, lat }));
  }
  return nearest;
}

/** Nächstgelegener Park (der Park selbst, wenn der Punkt darin liegt); null ohne Parkdaten */
export function findNearestPark(point: LngLat): Park | null {
  let best: Park | null = null;
  let bestDistance = Infinity;
  for (const park of listParks()) {
    const distance = distanceToAreaMeters(point, park.geometry);
    if (distance < bestDistance) [best, bestDistance] = [park, distance];
    if (distance === 0) break;
  }
  return best;
}

// ---------------------------------------------------------------------------
// Haltestellen
// ---------------------------------------------------------------------------

const toStation = (row: Record<string, unknown>): Station => ({
  id: Number(row.id),
  externalId: row.external_id === null ? null : String(row.external_id),
  name: String(row.name),
  type: row.type === null ? null : String(row.type),
  position: { lat: Number(row.lat), lng: Number(row.lng) },
});

/** Alle Haltestellen, optional nach Typ, z. B. für eine Auswahlliste im Frontend */
export function listStations(type?: string): Station[] {
  const rows =
    type === undefined
      ? db.prepare('SELECT * FROM stations ORDER BY name').all()
      : db.prepare('SELECT * FROM stations WHERE type = ? ORDER BY name').all(type);
  return rows.map(toStation);
}

export function getStation(id: number): Station | null {
  const row = db.prepare('SELECT * FROM stations WHERE id = ?').get(id);
  return row ? toStation(row) : null;
}

/** Haltestellen im Umkreis, nach Abstand sortiert */
export function findStationsWithin(point: LngLat, radiusMeters: number, type?: string): Station[] {
  const box = boundingBox(point, radiusMeters);
  return db
    .prepare('SELECT * FROM stations WHERE lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?')
    .all(box.minLat, box.maxLat, box.minLng, box.maxLng)
    .map(toStation)
    .filter((station) => type === undefined || station.type === type)
    .map((station) => ({ station, distance: distanceMeters(point, station.position) }))
    .filter(({ distance }) => distance <= radiusMeters)
    .sort((a, b) => a.distance - b.distance)
    .map(({ station }) => station);
}

// ---------------------------------------------------------------------------
// Sonstige POIs (Kirchen, Museen, Spielplätze, …)
// ---------------------------------------------------------------------------

const toPoi = (row: Record<string, unknown>): Poi => ({
  id: Number(row.id),
  source: String(row.source),
  category: String(row.category),
  name: row.name === null ? null : String(row.name),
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
