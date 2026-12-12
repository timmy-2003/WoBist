import { readFileSync } from 'node:fs';
import type { LngLat } from '../../shared/socket-events.ts';
import { pointInArea, type PolygonGeometry } from './geo.ts';

// Stadtgrenze Wien, dieselbe Datei wie für die Karte im Frontend (shared/data/wien-grenze.json).
// Gespielt wird nur innerhalb: Verstecke, Positionen und Tipps außerhalb lehnt lobby/lobbies.ts ab.

const boundary = JSON.parse(
  readFileSync(new URL('../../shared/data/wien-grenze.json', import.meta.url), 'utf8'),
) as { geometry: PolygonGeometry };

export const isInVienna = (point: LngLat): boolean => pointInArea(point, boundary.geometry);
