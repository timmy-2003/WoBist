import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gameEvents } from '../src/game/events.ts';
import {
  guess,
  joinLobby,
  leaveLobby,
  restartGame,
  setHidingSpot,
  setPosition,
  startGame,
} from '../src/lobby/lobbies.ts';
import { answerQuestion } from '../src/questions/index.ts';

const LOBBY = 'lobby-1';
const STEPHANSDOM = { lng: 16.3725, lat: 48.2085 };
const RIESENRAD = { lng: 16.3958, lat: 48.2166 };
const SCHOENBRUNN = { lng: 16.3122, lat: 48.1849 };

test('ganze Runde: verstecken, fragen, tippen, gewinnen, neu starten', (t) => {
  t.after(() => ['a', 'b', 'c'].forEach((id) => leaveLobby(LOBBY, id)));
  const finished: unknown[] = [];
  gameEvents.on('game:finished', (event) => finished.push(event));

  joinLobby(LOBBY, 'a', 'Anna');
  joinLobby(LOBBY, 'b', 'Ben');
  joinLobby(LOBBY, 'c', 'Cleo');
  assert.throws(() => joinLobby(LOBBY, 'd', 'anna'), /vergeben/);

  startGame(LOBBY);
  setHidingSpot(LOBBY, 'a', STEPHANSDOM);
  setHidingSpot(LOBBY, 'b', RIESENRAD);
  assert.throws(() => setHidingSpot(LOBBY, 'b', SCHOENBRUNN), /bereits gesetzt/);
  const lobby = setHidingSpot(LOBBY, 'c', SCHOENBRUNN);
  assert.equal(lobby.status, 'seeking');
  assert.ok(!JSON.stringify(lobby).includes('16.3958'), 'Versteck darf nicht im LobbyState stehen');

  // Radar braucht eine Position
  assert.throws(() => answerQuestion(LOBBY, 'a', { type: 'radar', radiusMeters: 1000 }), /Position/);
  setPosition(LOBBY, 'a', STEPHANSDOM);
  const radar = answerQuestion(LOBBY, 'a', { type: 'radar', radiusMeters: 5000 });
  assert.deepEqual(radar.answer, { type: 'radar', center: STEPHANSDOM, radiusMeters: 5000, within: true });
  assert.equal(radar.hidingSpotCount, 2);
  assert.equal(answerQuestion(LOBBY, 'a', { type: 'radar', radiusMeters: 250 }).answer.type, 'radar');
  assert.throws(() => answerQuestion(LOBBY, 'a', { type: 'radar', radiusMeters: 300 }), /Radius/);
  const thermometer = answerQuestion(LOBBY, 'a', { type: 'thermometer', pointA: RIESENRAD, pointB: STEPHANSDOM });
  assert.equal(thermometer.answer.type === 'thermometer' && thermometer.answer.closer, 'A');
  assert.throws(() => answerQuestion(LOBBY, 'a', { type: 'gibtsnicht' }), /Diese Frage gibt es nicht/);

  // Fehltipp kostet ein Leben, Treffer füllt auf
  assert.equal(guess(LOBBY, 'a', STEPHANSDOM).lives, 2);
  const hit = guess(LOBBY, 'a', RIESENRAD);
  assert.deepEqual(hit.foundPlayerNames, ['Ben']);
  assert.equal(hit.lives, 3);

  const end = guess(LOBBY, 'a', SCHOENBRUNN);
  assert.equal(end.lobby.status, 'finished');
  assert.equal(end.lobby.winnerName, 'Anna');
  assert.equal(finished.length, 1);

  const restarted = restartGame(LOBBY);
  assert.equal(restarted.status, 'waiting');
  assert.ok(restarted.players.every((p) => !p.eliminated && !p.hasHidingSpot && p.lives === 3 && !p.position));
  assert.equal(restarted.guesses.length, 0);
});
