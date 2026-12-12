import type { Feature, Polygon, Position } from 'geojson';
import type { LngLat } from '../../../shared/socket-events.ts';
import viennaBoundary from '../../../shared/data/wien-grenze.json';

// Stadtgrenze Wien aus Open Data Wien (Landesgrenze, CC BY 4.0), auf ca. 15 m vereinfacht.
// Dieselbe Datei prüft das Backend (backend/src/vienna.ts). Neu erzeugen: README, Abschnitt „Stadtgrenze“.

export const VIENNA_ATTRIBUTION =
  'Stadtgrenze: <a href="https://data.wien.gv.at" target="_blank">Stadt Wien – data.wien.gv.at</a> (CC BY 4.0)';

const viennaRing = (viennaBoundary as Feature<Polygon>).geometry.coordinates[0];
const [minLng, minLat, maxLng, maxLat] = viennaBoundary.properties.bbox;

/** Rand um Wien, in dem man die Karte noch verschieben kann (in Grad, etwa 10 km) */
const BOUNDS_MARGIN = 0.12;
export const VIENNA_MAX_BOUNDS: [[number, number], [number, number]] = [
  [minLng - BOUNDS_MARGIN, minLat - BOUNDS_MARGIN],
  [maxLng + BOUNDS_MARGIN, maxLat + BOUNDS_MARGIN],
];

/** Vorzeichenbehaftete Fläche: positiv = gegen den Uhrzeigersinn */
const signedArea = (ring: Position[]) =>
  ring.reduce((sum, [x1, y1], i) => {
    const [x2, y2] = ring[(i + 1) % ring.length];
    return sum + (x1 * y2 - x2 * y1);
  }, 0) / 2;

/** Ring mit gewünschter Umlaufrichtung; MapLibre erkennt Löcher an der Gegenrichtung zum Außenring */
const oriented = (ring: Position[], counterClockwise: boolean) =>
  signedArea(ring) > 0 === counterClockwise ? ring : [...ring].reverse();

/** Die ganze Welt mit Wien als Loch: wird grau über alles außerhalb gelegt */
export const viennaMask: Feature<Polygon> = {
  type: 'Feature',
  properties: {},
  geometry: {
    type: 'Polygon',
    coordinates: [
      oriented([[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]], true),
      oriented(viennaRing, false),
    ],
  },
};

export const viennaOutline: Feature<Polygon> = viennaBoundary as Feature<Polygon>;

/**
 * Liegt der Punkt in Wien? Ray-Casting wie `pointInArea` im Backend, das maßgeblich prüft.
 * Hier nur für sofortige Rückmeldung, z. B. bei der Versteck-Vorschau, die noch nicht beim Server ist.
 */
export function isInVienna({ lng, lat }: LngLat): boolean {
  let inside = false;
  for (let i = 0, j = viennaRing.length - 1; i < viennaRing.length; j = i++) {
    const [xi, yi] = viennaRing[i];
    const [xj, yj] = viennaRing[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
