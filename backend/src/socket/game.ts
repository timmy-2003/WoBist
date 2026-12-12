import { guess, restartGame, setHidingSpot, setPosition, startGame } from '../lobby/lobbies.ts';
import { type HandlerContext, respond } from './context.ts';

/** Spielablauf: Start, Neustart, Position, Versteck, Tipps */
export function registerGameHandlers({ socket, playerId, requireLobbyId, emitLobby, broadcastLobbies }: HandlerContext): void {
  socket.on('game:start', (ack) =>
    respond(ack, () => {
      emitLobby(startGame(requireLobbyId()));
      broadcastLobbies();
      return {};
    }),
  );

  socket.on('game:restart', (ack) =>
    respond(ack, () => {
      emitLobby(restartGame(requireLobbyId()));
      broadcastLobbies();
      return {};
    }),
  );

  socket.on('player:setPosition', (position, ack) =>
    respond(ack, () => {
      emitLobby(setPosition(requireLobbyId(), playerId, position));
      return {};
    }),
  );

  // Die Lobby enthält nur, dass jemand versteckt ist, nicht wo
  socket.on('player:setHidingSpot', (hidingSpot, ack) =>
    respond(ack, () => {
      emitLobby(setHidingSpot(requireLobbyId(), playerId, hidingSpot));
      broadcastLobbies();
      return {};
    }),
  );

  socket.on('game:guess', (position, ack) =>
    respond(ack, () => {
      const { lobby, foundPlayerNames, lives } = guess(requireLobbyId(), playerId, position);
      emitLobby(lobby);
      broadcastLobbies();
      return { foundPlayerNames, lives };
    }),
  );
}
