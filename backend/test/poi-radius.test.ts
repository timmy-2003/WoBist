import assert from 'node:assert/strict';
import { test } from 'node:test';
import { db } from '../src/db.ts';
import { joinLobby, leaveLobby, setHidingSpot, startGame } from '../src/lobby/lobbies.ts';
import { answerQuestion } from '../src/questions/index.ts';

const LOBBY = 'lobby-3';
const RIESENRAD = { lng: 16.3958, lat: 48.2166 };
const SCHOENBRUNN = { lng: 16.3122, lat: 48.1849 };

const { lastInsertRowid } = db
  .prepare(
    `INSERT INTO pois (source, osm_type, osm_id, category, category_group, name, lat, lng)
     VALUES ('osm', 'node', 1, 'attraction', 'sight', 'Wiener Riesenrad', ?, ?)`,
  )
  // 334 m von Bens Versteck am Riesenrad, 632 m von Annas
  .run(48.2190, 16.3985);
const poiId = Number(lastInsertRowid);

/** Fragt „Ort im Umkreis“ und liefert die Antwort mit passendem Typ */
function askPoiRadius(askerId: string, radiusMeters: number) {
  const { answer, hidingSpotCount } = answerQuestion(LOBBY, askerId, { type: 'poiRadius', poiId, radiusMeters });
  assert.equal(answer.type, 'poiRadius');
  return { ...(answer as Extract<typeof answer, { type: 'poiRadius' }>), hidingSpotCount };
}

test('Ort im Umkreis: Radius um einen POI, gilt für alle anderen Verstecke', (t) => {
  t.after(() => ['a', 'b', 'c'].forEach((id) => leaveLobby(LOBBY, id)));
  joinLobby(LOBBY, 'a', 'Anna');
  joinLobby(LOBBY, 'b', 'Ben');
  joinLobby(LOBBY, 'c', 'Cleo');
  startGame(LOBBY);
  setHidingSpot(LOBBY, 'a', { lng: 16.39, lat: 48.2185 });
  setHidingSpot(LOBBY, 'b', RIESENRAD);
  setHidingSpot(LOBBY, 'c', SCHOENBRUNN);

  const near = askPoiRadius('c', 500);
  assert.equal(near.within, true);
  assert.equal(near.poi.name, 'Wiener Riesenrad');
  assert.equal(near.hidingSpotCount, 2);
  assert.equal(askPoiRadius('c', 200).within, false);

  // Das eigene Versteck zählt nicht: Bens liegt 334 m vom POI entfernt, Annas 632 m
  assert.equal(askPoiRadius('b', 500).within, false, 'Bens eigenes Versteck zählt nicht');
  assert.equal(askPoiRadius('b', 1000).within, true, 'für Ben liegt Annas Versteck in 1 km');
});

test('Ort im Umkreis: ungültige Eingaben', (t) => {
  t.after(() => ['a', 'b'].forEach((id) => leaveLobby(LOBBY, id)));
  joinLobby(LOBBY, 'a', 'Anna');
  joinLobby(LOBBY, 'b', 'Ben');
  startGame(LOBBY);
  setHidingSpot(LOBBY, 'a', RIESENRAD);
  setHidingSpot(LOBBY, 'b', SCHOENBRUNN);

  assert.throws(() => answerQuestion(LOBBY, 'a', { type: 'poiRadius', poiId, radiusMeters: 300 }), /Radius/);
  assert.throws(() => answerQuestion(LOBBY, 'a', { type: 'poiRadius', poiId: 999_999, radiusMeters: 500 }), /Ort/);
  assert.throws(() => answerQuestion(LOBBY, 'a', { type: 'poiRadius', poiId: '1', radiusMeters: 500 }), /Ort/);
  assert.throws(() => answerQuestion(LOBBY, 'a', { type: 'poiRadius', radiusMeters: 500 }), /Ort/);
});
