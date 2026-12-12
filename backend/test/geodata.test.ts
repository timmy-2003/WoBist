import assert from 'node:assert/strict';
import { test } from 'node:test';
import { db } from '../src/db.ts';
import { findDistrictAt, findNearestPark, findPoisWithin, findStationsWithin } from '../src/geodata/index.ts';

// Kleine Testdaten statt echter Importe: ein quadratischer „Bezirk“, ein Park, zwei Haltestellen, ein POI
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
db.prepare('INSERT INTO parks (name, geojson) VALUES (?, ?)').run('Stadtpark', square(16.376, 48.203, 0.004));
db.prepare('INSERT INTO stations (name, type, lat, lng) VALUES (?, ?, ?, ?)').run('Stephansplatz', 'ubahn', 48.2083, 16.3721);
db.prepare('INSERT INTO stations (name, type, lat, lng) VALUES (?, ?, ?, ?)').run('Praterstern', 'ubahn', 48.2186, 16.3925);
db.prepare('INSERT INTO pois (source, external_id, category, name, lat, lng) VALUES (?, ?, ?, ?, ?, ?)').run(
  'osm', 'n1', 'church', 'Stephansdom', 48.2085, 16.3725,
);

const STEPHANSDOM = { lng: 16.3725, lat: 48.2085 };

test('findDistrictAt', () => {
  assert.equal(findDistrictAt(STEPHANSDOM)?.name, 'Innere Stadt');
  assert.equal(findDistrictAt({ lng: 16.5, lat: 48.3 }), null);
});

test('findNearestPark', () => {
  assert.equal(findNearestPark(STEPHANSDOM)?.name, 'Stadtpark');
});

test('findStationsWithin sortiert nach Abstand', () => {
  assert.deepEqual(
    findStationsWithin(STEPHANSDOM, 200).map((station) => station.name),
    ['Stephansplatz'],
  );
  assert.equal(findStationsWithin(STEPHANSDOM, 3000).length, 2);
});

test('findPoisWithin nach Kategorie', () => {
  assert.equal(findPoisWithin(STEPHANSDOM, 100, 'church')[0]?.name, 'Stephansdom');
  assert.equal(findPoisWithin(STEPHANSDOM, 100, 'museum').length, 0);
});
