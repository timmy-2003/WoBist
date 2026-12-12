import type { Polygon } from 'geojson';
import type { LngLat } from '../../../shared/socket-events.ts';

const EARTH_RADIUS_METERS = 6_371_000;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
const toDegrees = (radians: number) => (radians * 180) / Math.PI;

/** Kreis mit echtem Radius in Metern als Polygon, denn MapLibre-Kreise skalieren nicht mit dem Zoom */
export function circlePolygon(center: LngLat, radiusMeters: number, steps = 64): Polygon {
  const angularDistance = radiusMeters / EARTH_RADIUS_METERS;
  const lat = toRadians(center.lat);
  const lng = toRadians(center.lng);

  const ring: [number, number][] = [];
  for (let step = 0; step <= steps; step++) {
    const bearing = (2 * Math.PI * step) / steps;
    const pointLat = Math.asin(
      Math.sin(lat) * Math.cos(angularDistance) + Math.cos(lat) * Math.sin(angularDistance) * Math.cos(bearing),
    );
    const pointLng =
      lng +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(lat),
        Math.cos(angularDistance) - Math.sin(lat) * Math.sin(pointLat),
      );
    ring.push([toDegrees(pointLng), toDegrees(pointLat)]);
  }
  return { type: 'Polygon', coordinates: [ring] };
}

export function formatDistance(meters: number): string {
  return meters < 1000 ? `${meters} m` : `${meters / 1000} km`;
}
