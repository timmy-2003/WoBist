import { listLobbies } from '../lobby/lobbies.ts';
import { createHandlerContext, type GameServer } from './context.ts';
import { registerGameHandlers } from './game.ts';
import { registerLobbyHandlers } from './lobby.ts';
import { registerQuestionHandlers } from './questions.ts';

export type { GameServer } from './context.ts';

// Neuer Bereich (z. B. Accounts): eigene Datei mit register…Handlers(context), hier eine Zeile ergänzen.
// Middleware (z. B. Login-Prüfung) über io.use() in einer eigenen Datei, hier aufrufen.
export function registerSocketHandlers(io: GameServer): void {
  io.on('connection', (socket) => {
    socket.emit('lobbies:update', listLobbies());

    const context = createHandlerContext(io, socket);
    registerLobbyHandlers(context);
    registerGameHandlers(context);
    registerQuestionHandlers(context);
  });
}
