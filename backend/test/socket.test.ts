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

async function newClient(): Promise<Client> {
  const client: Client = connect(url, { transports: ['websocket'], forceNew: true });
  clients.push(client);
  await new Promise<void>((resolve) => client.once('connect', resolve));
  return client;
}

const nextLobbyUpdate = (client: Client) =>
  new Promise<LobbyState>((resolve) => client.once('lobby:update', resolve));

test('Runde über Sockets: beitreten, starten, verstecken, fragen, tippen, neu starten', async () => {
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

  const finishedUpdate = nextLobbyUpdate(ben);
  const result = await anna.emitWithAck('game:guess', { lng: 16.3958, lat: 48.2166 });
  assert.deepEqual(result, { ok: true, foundPlayerNames: ['Ben'], lives: 3 });
  const finished = await finishedUpdate;
  assert.equal(finished.status, 'finished');
  assert.equal(finished.winnerName, 'Anna');

  const waitingUpdate = nextLobbyUpdate(ben);
  assert.deepEqual(await ben.emitWithAck('game:restart'), { ok: true });
  assert.equal((await waitingUpdate).status, 'waiting');
});
