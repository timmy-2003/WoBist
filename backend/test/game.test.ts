import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gameEvents, type GameEventMap } from '../src/game/events.ts';
import {
  guess,
  joinLobby,
  leaveLobby,
  setHidingSpot,
  setPosition,
  startGame,
} from '../src/lobby/lobbies.ts';
import { answerQuestion } from '../src/questions/index.ts';

const LOBBY = 'lobby-1';
const STEPHANSDOM = { lng: 16.3725, lat: 48.2085 };
const RIESENRAD = { lng: 16.3958, lat: 48.2166 };
const SCHOENBRUNN = { lng: 16.3122, lat: 48.1849 };
// Flughafen Schwechat: knapp außerhalb von Wien
const SCHWECHAT = { lng: 16.5697, lat: 48.1103 };

test('ganze Runde: verstecken, fragen, tippen, gewinnen, Lobby wieder offen', (t) => {
  t.after(() => ['a', 'b', 'c'].forEach((id) => leaveLobby(LOBBY, id)));
  const finished: GameEventMap['game:finished'][0][] = [];
  gameEvents.on('game:finished', (event) => finished.push(event));

  joinLobby(LOBBY, 'a', 'Anna');
  assert.throws(() => startGame(LOBBY), /mindestens 2/, 'allein lässt sich nicht starten');
  joinLobby(LOBBY, 'b', 'Ben');
  joinLobby(LOBBY, 'c', 'Cleo');
  assert.throws(() => joinLobby(LOBBY, 'd', 'anna'), /vergeben/);

  startGame(LOBBY);
  // Gespielt wird nur in Wien
  assert.throws(() => setHidingSpot(LOBBY, 'a', SCHWECHAT), /Versteck muss in Wien/);
  assert.throws(() => setPosition(LOBBY, 'a', SCHWECHAT), /Position muss in Wien/);
  setHidingSpot(LOBBY, 'a', STEPHANSDOM);
  setHidingSpot(LOBBY, 'b', RIESENRAD);
  assert.throws(() => setHidingSpot(LOBBY, 'b', SCHOENBRUNN), /bereits gesetzt/);
  const lobby = setHidingSpot(LOBBY, 'c', SCHOENBRUNN);
  assert.equal(lobby.status, 'seeking');
  assert.ok(!JSON.stringify(lobby).includes('16.3958'), 'Versteck darf nicht im LobbyState stehen');

  // Radar braucht eine Position
  assert.throws(() => answerQuestion(LOBBY, 'a', { type: 'radar', radiusMeters: 1000 }), /Position/);
  setPosition(LOBBY, 'a', STEPHANSDOM);
  // Riesenrad (Ben) liegt knapp 2 km vom Stephansdom: außerhalb von 1 km
  const radar = answerQuestion(LOBBY, 'a', { type: 'radar', radiusMeters: 1000 });
  assert.deepEqual(radar.answer, { type: 'radar', center: STEPHANSDOM, radiusMeters: 1000, within: false });
  assert.equal(radar.hidingSpotCount, 2);
  assert.throws(() => answerQuestion(LOBBY, 'a', { type: 'radar', radiusMeters: 2000 }), /Radius/, 'höchstens 1 km');
  assert.equal(answerQuestion(LOBBY, 'a', { type: 'radar', radiusMeters: 250 }).answer.type, 'radar');
  // Zwei Radar-Fragen pro Minute; ungültige Anfragen oben zählen nicht mit
  assert.throws(() => answerQuestion(LOBBY, 'a', { type: 'radar', radiusMeters: 500 }), /2-mal pro Minute/);
  // Das Limit gilt pro Person: Ben kann trotzdem fragen
  setPosition(LOBBY, 'b', RIESENRAD);
  assert.equal(answerQuestion(LOBBY, 'b', { type: 'radar', radiusMeters: 500 }).answer.type, 'radar');
  const thermometer = answerQuestion(LOBBY, 'a', { type: 'thermometer', pointA: RIESENRAD, pointB: STEPHANSDOM });
  assert.equal(thermometer.answer.type === 'thermometer' && thermometer.answer.closer, 'A');
  assert.throws(() => answerQuestion(LOBBY, 'a', { type: 'gibtsnicht' }), /Diese Frage gibt es nicht/);

  // Tipp außerhalb Wiens wird abgelehnt und kostet kein Leben
  assert.throws(() => guess(LOBBY, 'a', SCHWECHAT), /innerhalb von Wien/);

  // Fehltipp kostet ein Leben, Treffer füllt auf
  assert.equal(guess(LOBBY, 'a', STEPHANSDOM).lives, 2);
  const hit = guess(LOBBY, 'a', RIESENRAD);
  assert.deepEqual(hit.foundPlayerNames, ['Ben']);
  assert.equal(hit.lives, 3);

  const end = guess(LOBBY, 'a', SCHOENBRUNN);
  assert.equal(finished.length, 1);
  const { result } = finished[0];
  assert.equal(result.status, 'finished');
  assert.equal(result.winnerName, 'Anna');
  assert.equal(result.guesses.length, 3, 'das Ergebnis behält die Tipps der Runde');
  assert.ok(result.players.find((p) => p.name === 'Cleo')?.eliminated);

  // Die Lobby ist sofort wieder im Warteraum: gleiche Leute, alles zurückgesetzt, offen für neue
  const lobbyAfter = end.lobby;
  assert.equal(lobbyAfter.status, 'waiting');
  const finishedGameId = lobbyAfter.gameId;
  assert.ok(finishedGameId, 'die Runde hatte eine ID');
  assert.equal(lobbyAfter.players.length, 3);
  assert.ok(lobbyAfter.players.every((p) => !p.eliminated && !p.hasHidingSpot && p.lives === 3 && !p.position));
  assert.equal(lobbyAfter.guesses.length, 0);
  assert.equal(lobbyAfter.winnerName, null);
  joinLobby(LOBBY, 'd', 'Dora');
  leaveLobby(LOBBY, 'd');

  // Neue Runde, neue ID: Im Browser gemerkte Antworten der alten Runde tauchen nicht wieder auf
  assert.notEqual(startGame(LOBBY).gameId, finishedGameId);
});
