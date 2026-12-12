import assert from 'node:assert/strict';
import { test } from 'node:test';
import { distanceMeters, pointInArea, type AreaGeometry } from '../src/geo.ts';

test('distanceMeters: Stephansdom → Riesenrad knapp 2 km', () => {
  const distance = distanceMeters({ lng: 16.3725, lat: 48.2085 }, { lng: 16.3958, lat: 48.2166 });
  assert.ok(distance > 1900 && distance < 2000, `war ${distance}`);
});

const squareWithHole: AreaGeometry = {
  type: 'Polygon',
  coordinates: [
    [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]],
    [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]],
  ],
};

test('pointInArea: Polygon mit Loch', () => {
  assert.equal(pointInArea({ lng: 1, lat: 1 }, squareWithHole), true);
  assert.equal(pointInArea({ lng: 5, lat: 5 }, squareWithHole), false, 'im Loch');
  assert.equal(pointInArea({ lng: 11, lat: 5 }, squareWithHole), false, 'außerhalb');
});

test('pointInArea: MultiPolygon', () => {
  const area: AreaGeometry = {
    type: 'MultiPolygon',
    coordinates: [
      [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]],
      [[[5, 5], [6, 5], [6, 6], [5, 6], [5, 5]]],
    ],
  };
  assert.equal(pointInArea({ lng: 5.5, lat: 5.5 }, area), true);
  assert.equal(pointInArea({ lng: 3, lat: 3 }, area), false);
});
