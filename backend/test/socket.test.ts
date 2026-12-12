import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { Server } from 'socket.io';
import { io as connect, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, LobbyState, ServerToClientEvents } from '../../shared/socket-events.ts';
import { registerSocketHandlers, type GameServer } from '../src/socket/index.ts';

// Echter Server mit echten Clients über localhost: prüft die Socket-Ebene inklusive Acknowledgements.

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

let io: GameServer;
let url: string;
const clients: Client[] = [];

before(async () => {
  const httpServer = createServer();
  io = new Server(httpServer);
  registerSocketHandlers(io);
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${(httpServer.address() as AddressInfo).port}`;
});

after(async () => {
  clients.forEach((client) => client.disconnect());
  await io.close();
});

/** `playerToken` wie im Browser (sessionStorage); ohne Token ist jede Verbindung eine neue Person */
async function newClient(playerToken?: string): Promise<Client> {
  const client: Client = connect(url, {
    transports: ['websocket'],
    forceNew: true,
    auth: playerToken ? { playerToken } : {},
  });
  clients.push(client);
  await new Promise<void>((resolve) => client.once('connect', resolve));
  return client;
}

const nextLobbyUpdate = (client: Client) =>
  new Promise<LobbyState>((resolve) => client.once('lobby:update', resolve));

test('Runde über Sockets: beitreten, starten, verstecken, fragen, tippen, Lobby wieder offen', async () => {
  const anna = await newClient();
  const ben = await newClient();
  const lobbyId = 'lobby-2';

  const joined = await anna.emitWithAck('lobby:join', { lobbyId, playerName: 'Anna' });
  assert.equal(joined.ok, true);
  assert.equal((await ben.emitWithAck('lobby:join', { lobbyId, playerName: 'anna' })).ok, false, 'Name doppelt');
  assert.equal((await ben.emitWithAck('lobby:join', { lobbyId, playerName: 'Ben' })).ok, true);

  assert.deepEqual(await anna.emitWithAck('question:ask', { type: 'radar', radiusMeters: 500 }), {
    ok: false,
    error: 'Das ist in dieser Spielphase nicht möglich.',
  });

  const hidingUpdate = nextLobbyUpdate(ben);
  assert.deepEqual(await anna.emitWithAck('game:start'), { ok: true });
  assert.equal((await hidingUpdate).status, 'hiding');

  await anna.emitWithAck('player:setHidingSpot', { lng: 16.3725, lat: 48.2085 });
  const seekingUpdate = nextLobbyUpdate(anna);
  await ben.emitWithAck('player:setHidingSpot', { lng: 16.3958, lat: 48.2166 });
  assert.equal((await seekingUpdate).status, 'seeking');

  const thermometer = await anna.emitWithAck('question:ask', {
    type: 'thermometer',
    pointA: { lng: 16.396, lat: 48.217 },
    pointB: { lng: 16.3, lat: 48.1 },
  });
  assert.ok(thermometer.ok && thermometer.answer.type === 'thermometer' && thermometer.answer.closer === 'A');

  const finishedResult = new Promise<LobbyState>((resolve) => ben.once('game:finished', resolve));
  const waitingUpdate = nextLobbyUpdate(ben);
  const result = await anna.emitWithAck('game:guess', { lng: 16.3958, lat: 48.2166 });
  assert.deepEqual(result, { ok: true, foundPlayerNames: ['Ben'], lives: 3 });
  const finished = await finishedResult;
  assert.equal(finished.status, 'finished');
  assert.equal(finished.winnerName, 'Anna');

  // Lobby ist sofort wieder im Warteraum und für neue Leute offen
  assert.equal((await waitingUpdate).status, 'waiting');
  const cleo = await newClient();
  assert.equal((await cleo.emitWithAck('lobby:join', { lobbyId, playerName: 'Cleo' })).ok, true);
});

test('Neuladen: gleiche Person mit gleichem Token, Spiel und Versteck bleiben', async () => {
  const lobbyId = 'lobby-1';
  const token = 'token-dora-0123456789';
  const dora = await newClient(token);
  const emil = await newClient();
  const joined = await dora.emitWithAck('lobby:join', { lobbyId, playerName: 'Dora' });
  assert.ok(joined.ok);
  await emil.emitWithAck('lobby:join', { lobbyId, playerName: 'Emil' });
  await dora.emitWithAck('game:start');
  await dora.emitWithAck('player:setHidingSpot', { lng: 16.3725, lat: 48.2085 });

  // Seite neu laden: alte Verbindung weg, neue mit demselben Token
  dora.disconnect();
  const doraAgain = await newClient(token);
  const resumed = await doraAgain.emitWithAck('session:resume');
  assert.ok(resumed.ok && resumed.session);
  assert.equal(resumed.session.playerId, joined.playerId);
  assert.equal(resumed.session.lobby.status, 'hiding');
  assert.deepEqual(resumed.session.hidingSpot, { lng: 16.3725, lat: 48.2085 });

  // Nach der Kulanzzeit ist Dora noch da und bekommt Updates ihrer Lobby
  await new Promise((resolve) => setTimeout(resolve, 500));
  const seeking = nextLobbyUpdate(doraAgain);
  await emil.emitWithAck('player:setHidingSpot', { lng: 16.3958, lat: 48.2166 });
  const lobby = await seeking;
  assert.equal(lobby.status, 'seeking');
  assert.equal(lobby.players.length, 2);

  // Fremde sehen nie ein Versteck, auch nicht beim Wiederverbinden
  const emilResumed = await emil.emitWithAck('session:resume');
  assert.ok(emilResumed.ok && emilResumed.session);
  assert.deepEqual(emilResumed.session.hidingSpot, { lng: 16.3958, lat: 48.2166 });
  assert.ok(!JSON.stringify(emilResumed.session.lobby).includes('16.3725'));
});

test('Wer nach der Kulanzzeit nicht zurückkommt, wird entfernt', async () => {
  const lobbyId = 'lobby-3';
  const token = 'token-finn-0123456789';
  const finn = await newClient(token);
  const gina = await newClient();
  await finn.emitWithAck('lobby:join', { lobbyId, playerName: 'Finn' });
  await gina.emitWithAck('lobby:join', { lobbyId, playerName: 'Gina' });

  const removed = nextLobbyUpdate(gina);
  finn.disconnect();
  assert.deepEqual((await removed).players.map((player) => player.name), ['Gina']);

  const finnLater = await newClient(token);
  assert.deepEqual(await finnLater.emitWithAck('session:resume'), { ok: true, session: null });
});
