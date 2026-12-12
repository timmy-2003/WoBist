import { joinLobby, leaveLobby, LobbyError } from '../lobby/lobbies.ts';
import { type HandlerContext, respond, room } from './context.ts';

/** Beitreten und Verlassen von Lobbies */
export function registerLobbyHandlers({ io, socket, playerId, broadcastLobbies }: HandlerContext): void {
  const leaveCurrentLobby = () => {
    const { lobbyId } = socket.data;
    if (!lobbyId) return;

    socket.data.lobbyId = undefined;
    socket.leave(room(lobbyId));
    io.to(room(lobbyId)).emit('lobby:update', leaveLobby(lobbyId, playerId));
    broadcastLobbies();
  };

  socket.on('lobby:join', (payload, ack) =>
    respond(ack, () => {
      const lobbyId = String(payload?.lobbyId);
      if (socket.data.lobbyId === lobbyId) throw new LobbyError('Du bist bereits in dieser Lobby.');

      const lobby = joinLobby(lobbyId, playerId, payload?.playerName);
      leaveCurrentLobby();
      socket.data.lobbyId = lobbyId;
      socket.join(room(lobbyId));

      socket.to(room(lobbyId)).emit('lobby:update', lobby);
      broadcastLobbies();
      return { lobby, playerId };
    }),
  );

  socket.on('lobby:leave', leaveCurrentLobby);
  socket.on('disconnect', leaveCurrentLobby);
}
