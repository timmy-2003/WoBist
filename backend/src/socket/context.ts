import type { Server, Socket } from 'socket.io';
import type { ClientToServerEvents, LobbyState, ServerToClientEvents } from '../../../shared/socket-events.ts';
import { listLobbies, LobbyError } from '../lobby/lobbies.ts';

export interface SocketData {
  lobbyId?: string;
  /** Gesetzt beim Verbinden aus dem Token im Handshake, siehe sessions.ts */
  playerId: string;
}

/**
 * Spieler-ID dieser Verbindung. Bleibt pro Browser-Tab gleich, auch nach einem Neuladen (sessions.ts).
 * Accounts ändern nur diese Stelle bzw. die Zuordnung in sessions.ts.
 */
export const playerIdOf = (socket: GameSocket): string => socket.data.playerId;

export type GameServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
export type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

export const room = (lobbyId: string) => `lobby:${lobbyId}`;

/** Was jeder Handler-Bereich (lobby.ts, game.ts, …) pro Verbindung bekommt */
export interface HandlerContext {
  io: GameServer;
  socket: GameSocket;
  /** Spieler-ID dieser Verbindung, siehe playerIdOf */
  playerId: string;
  /** Lobby der Verbindung oder LobbyError */
  requireLobbyId: () => string;
  /** Detailzustand an alle in der Lobby */
  emitLobby: (lobby: LobbyState) => void;
  /** Lobby-Übersicht an alle Verbindungen */
  broadcastLobbies: () => void;
}

export function createHandlerContext(io: GameServer, socket: GameSocket): HandlerContext {
  return {
    io,
    socket,
    playerId: playerIdOf(socket),
    requireLobbyId: () => {
      const { lobbyId } = socket.data;
      if (!lobbyId) throw new LobbyError('Du bist in keiner Lobby.');
      return lobbyId;
    },
    emitLobby: (lobby) => io.to(room(lobby.id)).emit('lobby:update', lobby),
    broadcastLobbies: () => io.emit('lobbies:update', listLobbies()),
  };
}

function errorMessage(err: unknown): string {
  if (err instanceof LobbyError) return err.message;
  console.error(err);
  return 'Unbekannter Fehler.';
}

type Ack<T> = (result: ({ ok: true } & T) | { ok: false; error: string }) => void;

/**
 * Führt `run` aus und beantwortet das Acknowledgement: `{ ok: true, ...Ergebnis }` oder
 * `{ ok: false, error }`. LobbyError-Meldungen gehen an den Client, alles andere wird geloggt.
 * Ohne Callback (fehlerhafter Client) passiert nichts.
 */
export function respond<T extends object>(ack: Ack<T>, run: () => T): void {
  if (typeof ack !== 'function') return;
  try {
    ack({ ok: true, ...run() });
  } catch (err) {
    ack({ ok: false, error: errorMessage(err) });
  }
}
