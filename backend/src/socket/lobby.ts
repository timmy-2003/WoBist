import { findLobbyOfPlayer, getHidingSpot, joinLobby, leaveLobby, LobbyError } from '../lobby/lobbies.ts';
import { type HandlerContext, respond, room } from './context.ts';
import { connectionClosed, connectionOpened } from './sessions.ts';

/** Beitreten, Verlassen und Wiederverbinden nach einem Neuladen */
export function registerLobbyHandlers({ io, socket, playerId, broadcastLobbies }: HandlerContext): void {
  const removeFromLobby = (lobbyId: string) => {
    io.to(room(lobbyId)).emit('lobby:update', leaveLobby(lobbyId, playerId));
    broadcastLobbies();
  };

  const leaveCurrentLobby = () => {
    const { lobbyId } = socket.data;
    if (!lobbyId) return;

    socket.data.lobbyId = undefined;
    socket.leave(room(lobbyId));
    removeFromLobby(lobbyId);
  };

  // Wer nach einem Neuladen wiederkommt, ist sofort wieder im Raum seiner Lobby
  connectionOpened(playerId);
  const currentLobby = findLobbyOfPlayer(playerId);
  if (currentLobby) {
    socket.data.lobbyId = currentLobby.id;
    socket.join(room(currentLobby.id));
  }

  socket.on('session:resume', (ack) =>
    respond(ack, () => {
      const lobby = findLobbyOfPlayer(playerId);
      return { session: lobby && { lobby, playerId, hidingSpot: getHidingSpot(playerId) } };
    }),
  );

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

  // Ausdrücklich verlassen: sofort raus
  socket.on('lobby:leave', leaveCurrentLobby);

  // Verbindung weg (Neuladen, Funkloch): erst nach der Kulanzzeit raus, außer die Person kommt zurück
  socket.on('disconnect', () =>
    connectionClosed(playerId, () => {
      const lobby = findLobbyOfPlayer(playerId);
      if (lobby) removeFromLobby(lobby.id);
    }),
  );
}
