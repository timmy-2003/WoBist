import { gameEvents } from '../game/events.ts';
import { listLobbies } from '../lobby/lobbies.ts';
import { createHandlerContext, room, type GameServer } from './context.ts';
import { registerGameHandlers } from './game.ts';
import { registerLobbyHandlers } from './lobby.ts';
import { registerQuestionHandlers } from './questions.ts';
import { playerIdForToken } from './sessions.ts';

export type { GameServer } from './context.ts';

// Neuer Bereich (z. B. Accounts): eigene Datei mit register…Handlers(context), hier eine Zeile ergänzen.
// Middleware (z. B. Login-Prüfung) über io.use() in einer eigenen Datei, hier aufrufen.
export function registerSocketHandlers(io: GameServer): void {
  // Rundenergebnis an alle in der Lobby; kommt vor dem lobby:update, das schon den Warteraum zeigt
  gameEvents.on('game:finished', ({ lobbyId, result }) => io.to(room(lobbyId)).emit('game:finished', result));

  io.on('connection', (socket) => {
    const auth = socket.handshake.auth as { playerToken?: unknown } | undefined;
    socket.data.playerId = playerIdForToken(auth?.playerToken);
    socket.emit('lobbies:update', listLobbies());

    const context = createHandlerContext(io, socket);
    registerLobbyHandlers(context);
    registerGameHandlers(context);
    registerQuestionHandlers(context);
  });
}
