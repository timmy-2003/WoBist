// Fragt die POIs für Wien bei der Overpass-API ab und schreibt das Ergebnis nach database/seeds/osm-pois.json.
// Aufruf: npm run fetch:pois -w backend. Die Datei danach committen; das Backend lädt sie beim Start.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { assertCompleteResponse, formatOverpassJson } from '../seeds/overpass.ts';

const QUERY_FILE = new URL('../../../data/overpass/wien-pois.overpassql', import.meta.url);
const OUTPUT_FILE = new URL('../../../database/seeds/osm-pois.json', import.meta.url);
const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

const query = readFileSync(QUERY_FILE, 'utf8');
console.log(`Frage Overpass ab (${OVERPASS_URL}) …`);

const response = await fetch(OVERPASS_URL, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
    'User-Agent': 'WoBist-POI-Fetch',
  },
  body: new URLSearchParams({ data: query }),
});
if (!response.ok) {
  throw new Error(`Overpass antwortet mit ${response.status} ${response.statusText}; Seed-Datei bleibt unverändert`);
}

const data: unknown = await response.json();
assertCompleteResponse(data);

writeFileSync(OUTPUT_FILE, formatOverpassJson(data));
console.log(`${data.elements.length} Elemente gespeichert in ${fileURLToPath(OUTPUT_FILE)}`);
