import type { LngLat } from '../../shared/socket-events.ts';

const EARTH_RADIUS_METERS = 6_371_000;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** Luftlinie zwischen zwei Punkten (Haversine-Formel) */
export function distanceMeters(from: LngLat, to: LngLat): number {
  const deltaLat = toRadians(to.lat - from.lat);
  const deltaLng = toRadians(to.lng - from.lng);
  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * Math.sin(deltaLng / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(a));
}

/** Kleinster Abstand von `point` zu einem der `targets`; `Infinity` bei leerer Liste */
export function nearestDistanceMeters(point: LngLat, targets: LngLat[]): number {
  return Math.min(...targets.map((target) => distanceMeters(point, target)));
}

// Minimale GeoJSON-Typen für Flächen (Koordinaten als [lng, lat]), ohne extra Abhängigkeit
export type Position = [number, number] | number[];
export interface PolygonGeometry {
  type: 'Polygon';
  coordinates: Position[][];
}
export interface MultiPolygonGeometry {
  type: 'MultiPolygon';
  coordinates: Position[][][];
}
export type AreaGeometry = PolygonGeometry | MultiPolygonGeometry;

/** Ray-Casting für einen Ring; auf Stadtgröße reicht die flache Rechnung in Grad */
function pointInRing({ lng, lat }: LngLat, ring: Position[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Liegt der Punkt in der Fläche? Erster Ring ist die Außengrenze, weitere Ringe sind Löcher */
export function pointInArea(point: LngLat, area: AreaGeometry): boolean {
  const polygons = area.type === 'Polygon' ? [area.coordinates] : area.coordinates;
  return polygons.some(
    ([outer, ...holes]) => outer !== undefined && pointInRing(point, outer) && !holes.some((hole) => pointInRing(point, hole)),
  );
}
