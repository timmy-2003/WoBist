import assert from 'node:assert/strict';
import { test } from 'node:test';
import { db } from '../src/db.ts';
import { findDistrictAt, findPoisWithin, getPoi, searchPois, summarizePoi } from '../src/geodata/index.ts';

// Kleine Testdaten statt echter Importe: ein quadratischer „Bezirk“ und einige POIs
const square = (minLng: number, minLat: number, size: number) =>
  JSON.stringify({
    type: 'Polygon',
    coordinates: [
      [
        [minLng, minLat],
        [minLng + size, minLat],
        [minLng + size, minLat + size],
        [minLng, minLat + size],
        [minLng, minLat],
      ],
    ],
  });

db.prepare('INSERT INTO districts (number, name, geojson) VALUES (?, ?, ?)').run(1, 'Innere Stadt', square(16.35, 48.19, 0.04));

const insertPoi = db.prepare(
  `INSERT INTO pois (source, osm_type, osm_id, category, category_group, name, tags, lat, lng)
   VALUES ('osm', 'node', ?, ?, ?, ?, ?, ?, ?)`,
);
insertPoi.run(1, 'attraction', 'sight', 'Stephansdom', '{}', 48.2085, 16.3725);
insertPoi.run(2, 'cafe', 'food', 'Café Central', '{"addr:street":"Herrengasse"}', 48.2104, 16.3655);
insertPoi.run(3, 'fast_food', 'food', "McDonald's", '{"addr:street":"Handelskai"}', 48.2311, 16.3869);
insertPoi.run(4, 'fast_food', 'food', "McDonald's", '{}', 48.1980, 16.3480);
insertPoi.run(5, 'museum', 'sight', 'Central Museum 100% echt', '{}', 48.2000, 16.3600);
// Haltestellen kommen aus einer anderen Quelle, Linien mit ';' getrennt wie im Import
db.prepare(
  `INSERT INTO pois (source, external_id, category, category_group, name, tags, lat, lng)
   VALUES ('wiener_linien', ?, ?, 'transport', ?, ?, ?, ?)`,
).run('60200627', 'subway', 'Stephansplatz', '{"lines":"U1;U3","modes":"ptMetro"}', 48.2083, 16.3721);

const STEPHANSDOM = { lng: 16.3725, lat: 48.2085 };

test('findDistrictAt', () => {
  assert.equal(findDistrictAt(STEPHANSDOM)?.name, 'Innere Stadt');
  assert.equal(findDistrictAt({ lng: 16.5, lat: 48.3 }), null);
});

test('findPoisWithin nach Kategorie', () => {
  assert.equal(findPoisWithin(STEPHANSDOM, 100, 'attraction')[0]?.name, 'Stephansdom');
  assert.equal(findPoisWithin(STEPHANSDOM, 100, 'museum').length, 0);
});

test('searchPois: Teilwort, Namensanfang zuerst, ohne Groß-/Kleinschreibung', () => {
  assert.deepEqual(
    searchPois('central').map((poi) => poi.name),
    ['Central Museum 100% echt', 'Café Central'],
  );
});

test('searchPois filtert nach Gruppe und findet gleichnamige Orte', () => {
  assert.deepEqual(searchPois('central', 'food').map((poi) => poi.name), ['Café Central']);
  assert.equal(searchPois("McDonald's").length, 2);
  assert.equal(searchPois("McDonald's", 'sight').length, 0);
});

test('searchPois nimmt % und _ wörtlich', () => {
  assert.deepEqual(searchPois('100%').map((poi) => poi.name), ['Central Museum 100% echt']);
  assert.equal(searchPois('_').length, 0);
});

test('summarizePoi mit und ohne Straße', () => {
  const [withStreet, withoutStreet] = searchPois("McDonald's").map(summarizePoi);
  assert.deepEqual(
    [withStreet.street, withoutStreet.street].sort(),
    ['Handelskai', null].sort(),
  );
  const central = getPoi(searchPois('Café Central')[0].id);
  assert.ok(central);
  assert.deepEqual(summarizePoi(central), {
    id: central.id,
    name: 'Café Central',
    category: 'cafe',
    categoryGroup: 'food',
    street: 'Herrengasse',
    lines: [],
    position: { lat: 48.2104, lng: 16.3655 },
  });
  assert.equal(getPoi(999_999), null);
});

test('Haltestellen: Gruppe transport, Linien statt Straße', () => {
  const [station] = searchPois('stephansplatz', 'transport').map(summarizePoi);
  assert.equal(station.name, 'Stephansplatz');
  assert.equal(station.category, 'subway');
  assert.equal(station.categoryGroup, 'transport');
  assert.equal(station.street, null);
  assert.deepEqual(station.lines, ['U1', 'U3']);
  assert.equal(searchPois('stephansplatz', 'sight').length, 0);
});
