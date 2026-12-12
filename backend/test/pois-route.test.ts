import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import type { PoiSummary } from '../../shared/questions.ts';
import { app } from '../src/app.ts';
import { db } from '../src/db.ts';

// Echter HTTP-Server über localhost: prüft Parameter und Antwortformat von GET /api/pois

const insertPoi = db.prepare(
  `INSERT INTO pois (source, osm_type, osm_id, category, category_group, name, tags, lat, lng)
   VALUES ('osm', 'node', ?, ?, ?, ?, ?, ?, ?)`,
);
insertPoi.run(1, 'cafe', 'food', 'Café Central', '{"addr:street":"Herrengasse"}', 48.2104, 16.3655);
insertPoi.run(2, 'museum', 'sight', 'Central Museum', '{}', 48.2, 16.36);
db.prepare(
  `INSERT INTO pois (source, external_id, category, category_group, name, tags, lat, lng)
   VALUES ('wiener_linien', '1', 'tram', 'transport', 'Centralfriedhof', '{"lines":"6;71"}', 48.15, 16.44)`,
).run();

let server: Server;
let baseUrl: string;

before(async () => {
  server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/pois`;
});

after(() => server.close());

const search = async (params: string): Promise<PoiSummary[]> => {
  const response = await fetch(`${baseUrl}?${params}`);
  assert.equal(response.status, 200);
  return (await response.json()) as PoiSummary[];
};

test('GET /api/pois sucht nach Namen und liefert PoiSummary', async () => {
  const results = await search('q=central');
  assert.deepEqual(results.map((poi) => poi.name), ['Central Museum', 'Centralfriedhof', 'Café Central']);
  assert.deepEqual(results[2], {
    id: results[2].id,
    name: 'Café Central',
    category: 'cafe',
    categoryGroup: 'food',
    street: 'Herrengasse',
    lines: [],
    position: { lat: 48.2104, lng: 16.3655 },
  });
  assert.equal(JSON.stringify(results).includes('tags'), false, 'alle OSM-Tags bleiben im Backend');
});

test('GET /api/pois: Gruppe filtert, unbekannte Gruppe wird ignoriert', async () => {
  assert.deepEqual((await search('q=central&group=food')).map((poi) => poi.name), ['Café Central']);
  const stations = await search('q=central&group=transport');
  assert.deepEqual(stations.map((poi) => [poi.name, poi.lines]), [['Centralfriedhof', ['6', '71']]]);
  assert.equal((await search('q=central&group=gibtsnicht')).length, 3);
});

test('GET /api/pois: unter 2 Zeichen keine Suche', async () => {
  assert.deepEqual(await search('q=c'), []);
  assert.deepEqual(await search('q=%20%20'), []);
  assert.deepEqual(await search(''), []);
});
