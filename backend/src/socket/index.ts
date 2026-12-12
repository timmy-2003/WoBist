import type { Server } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '../../../shared/socket-events.ts';
import {
  joinLobby,
  leaveLobby,
  listLobbies,
  LobbyError,
  restartGame,
  setHidingSpot,
  setPosition,
  startGame,
} from '../lobby/lobbies.ts';

interface SocketData {
  lobbyId?: string;
}

export type GameServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

const room = (lobbyId: string) => `lobby:${lobbyId}`;

function errorMessage(err: unknown): string {
  if (err instanceof LobbyError) return err.message;
  console.error(err);
  return 'Unbekannter Fehler.';
}

export function registerSocketHandlers(io: GameServer): void {
  const broadcastLobbies = () => io.emit('lobbies:update', listLobbies());

  io.on('connection', (socket) => {
    socket.emit('lobbies:update', listLobbies());

    const leaveCurrentLobby = () => {
      const { lobbyId } = socket.data;
      if (!lobbyId) return;

      socket.data.lobbyId = undefined;
      socket.leave(room(lobbyId));
      io.to(room(lobbyId)).emit('lobby:update', leaveLobby(lobbyId, socket.id));
      broadcastLobbies();
    };

    socket.on('lobby:join', (payload, ack) => {
      if (typeof ack !== 'function') return;

      try {
        const lobbyId = String(payload?.lobbyId);
        if (socket.data.lobbyId === lobbyId) throw new LobbyError('Du bist bereits in dieser Lobby.');

        const lobby = joinLobby(lobbyId, socket.id, payload?.playerName);
        leaveCurrentLobby();
        socket.data.lobbyId = lobbyId;
        socket.join(room(lobbyId));

        ack({ ok: true, lobby, playerId: socket.id });
        socket.to(room(lobbyId)).emit('lobby:update', lobby);
        broadcastLobbies();
      } catch (err) {
        ack({ ok: false, error: errorMessage(err) });
      }
    });

    const requireLobbyId = (): string => {
      const { lobbyId } = socket.data;
      if (!lobbyId) throw new LobbyError('Du bist in keiner Lobby.');
      return lobbyId;
    };

    socket.on('lobby:leave', leaveCurrentLobby);

    socket.on('game:start', (ack) => {
      if (typeof ack !== 'function') return;

      try {
        const lobbyId = requireLobbyId();
        const lobby = startGame(lobbyId);
        ack({ ok: true });
        io.to(room(lobbyId)).emit('lobby:update', lobby);
        broadcastLobbies();
      } catch (err) {
        ack({ ok: false, error: errorMessage(err) });
      }
    });

    socket.on('player:setPosition', (position, ack) => {
      if (typeof ack !== 'function') return;

      try {
        const lobbyId = requireLobbyId();
        const lobby = setPosition(lobbyId, socket.id, position);
        ack({ ok: true });
        io.to(room(lobbyId)).emit('lobby:update', lobby);
      } catch (err) {
        ack({ ok: false, error: errorMessage(err) });
      }
    });

    // Die Koordinaten kennen nur der Server und die eigene Person; die anderen erfahren nur,
    // dass ein Versteck gesetzt ist. Haben alle eines, wechselt die Lobby in die Suchphase.
    socket.on('player:setHidingSpot', (hidingSpot, ack) => {
      if (typeof ack !== 'function') return;

      try {
        const lobbyId = requireLobbyId();
        const lobby = setHidingSpot(lobbyId, socket.id, hidingSpot);
        ack({ ok: true });
        io.to(room(lobbyId)).emit('lobby:update', lobby);
        broadcastLobbies();
      } catch (err) {
        ack({ ok: false, error: errorMessage(err) });
      }
    });

    socket.on('game:restart', (ack) => {
      if (typeof ack !== 'function') return;

      try {
        const lobbyId = requireLobbyId();
        const lobby = restartGame(lobbyId);
        ack({ ok: true });
        io.to(room(lobbyId)).emit('lobby:update', lobby);
        broadcastLobbies();
      } catch (err) {
        ack({ ok: false, error: errorMessage(err) });
      }
    });

    socket.on('disconnect', leaveCurrentLobby);
  });
}
