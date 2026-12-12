// Lädt die Landesgrenze Wien von Open Data Wien und schreibt sie vereinfacht nach shared/data/wien-grenze.json
// (gelesen vom Frontend für die Karte und vom Backend für die Prüfung „liegt in Wien“).
//   node frontend/scripts/vienna-boundary.mjs [Toleranz in Metern, Standard 15]
// Daten: Stadt Wien – data.wien.gv.at, CC BY 4.0 (Quellenangabe auf der Karte, siehe src/lib/vienna.ts)

import { writeFileSync } from 'node:fs';

const URL_WFS =
  'https://data.wien.gv.at/daten/geo?service=WFS&request=GetFeature&version=1.1.0' +
  '&typeName=ogdwien:LANDESGRENZEOGD&srsName=EPSG:4326&outputFormat=json';
const OUTPUT = new URL('../../shared/data/wien-grenze.json', import.meta.url);
const toleranceMeters = Number(process.argv[2] ?? 15);

const response = await fetch(URL_WFS);
if (!response.ok) throw new Error(`Open Data Wien: HTTP ${response.status}`);
const ring = (await response.json()).features[0].geometry.coordinates[0];

// Abstand in Metern, lokal flach genähert; Wien ist klein genug
const lat0 = (48.2 * Math.PI) / 180;
const toMeters = ([lng, lat]) => [lng * 111320 * Math.cos(lat0), lat * 110574];

function distanceToLine(point, start, end) {
  const [px, py] = toMeters(point);
  const [ax, ay] = toMeters(start);
  const [bx, by] = toMeters(end);
  const length = Math.hypot(bx - ax, by - ay);
  if (length === 0) return Math.hypot(px - ax, py - ay);
  return Math.abs((by - ay) * px - (bx - ax) * py + bx * ay - by * ax) / length;
}

/** Douglas-Peucker: behält nur Punkte, die mehr als `tolerance` Meter von der vereinfachten Linie abweichen */
function simplify(points, tolerance) {
  if (points.length < 3) return points;
  let maxDistance = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const distance = distanceToLine(points[i], points[0], points.at(-1));
    if (distance > maxDistance) [maxDistance, index] = [distance, i];
  }
  if (maxDistance <= tolerance) return [points[0], points.at(-1)];
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
}

// Der Ring ist geschlossen; in zwei Hälften vereinfachen, damit Anfang und Ende erhalten bleiben
const half = Math.floor(ring.length / 2);
const simplified = [
  ...simplify(ring.slice(0, half + 1), toleranceMeters).slice(0, -1),
  ...simplify(ring.slice(half), toleranceMeters),
].map(([lng, lat]) => [Number(lng.toFixed(5)), Number(lat.toFixed(5))]);

const lngs = simplified.map(([lng]) => lng);
const lats = simplified.map(([, lat]) => lat);
const feature = {
  type: 'Feature',
  properties: {
    name: 'Wien',
    source: 'Stadt Wien – data.wien.gv.at, Landesgrenze Wien (LANDESGRENZEOGD), CC BY 4.0',
    simplifiedMeters: toleranceMeters,
    bbox: [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)],
  },
  geometry: { type: 'Polygon', coordinates: [simplified] },
};
writeFileSync(OUTPUT, JSON.stringify(feature) + '\n');
console.log(`Stadtgrenze: ${ring.length} → ${simplified.length} Punkte, gespeichert in shared/data/wien-grenze.json`);
