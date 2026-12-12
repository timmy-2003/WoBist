import type { LobbyState, LobbySummary, Player } from '../../../shared/socket-events.ts';

// Lobbies liegen vorerst nur im Arbeitsspeicher und sind nach einem Neustart leer.

const MAX_NAME_LENGTH = 20;
const DEFAULT_LOBBY_NAMES = ['Innere Stadt', 'Prater', 'Schönbrunn'];

export class LobbyError extends Error {}

const lobbies = new Map<string, LobbyState>(
  DEFAULT_LOBBY_NAMES.map((name, index) => {
    const id = `lobby-${index + 1}`;
    return [id, { id, name, status: 'waiting', players: [] }];
  }),
);

function getLobby(lobbyId: string): LobbyState {
  const lobby = lobbies.get(lobbyId);
  if (!lobby) throw new LobbyError('Diese Lobby gibt es nicht.');
  return lobby;
}

export function listLobbies(): LobbySummary[] {
  return [...lobbies.values()].map(({ id, name, status, players }) => ({
    id,
    name,
    status,
    playerCount: players.length,
  }));
}

export function joinLobby(lobbyId: string, playerId: string, rawName: unknown): LobbyState {
  const lobby = getLobby(lobbyId);
  const name = typeof rawName === 'string' ? rawName.trim() : '';

  if (!name) throw new LobbyError('Bitte gib einen Namen ein.');
  if (name.length > MAX_NAME_LENGTH) {
    throw new LobbyError(`Der Name darf höchstens ${MAX_NAME_LENGTH} Zeichen lang sein.`);
  }
  if (lobby.status === 'running') throw new LobbyError('In dieser Lobby läuft bereits ein Spiel.');
  if (lobby.players.some((player) => player.name.toLowerCase() === name.toLowerCase())) {
    throw new LobbyError('Dieser Name ist in der Lobby schon vergeben.');
  }

  const player: Player = { id: playerId, name };
  lobby.players.push(player);
  return lobby;
}

export function leaveLobby(lobbyId: string, playerId: string): LobbyState {
  const lobby = getLobby(lobbyId);
  lobby.players = lobby.players.filter((player) => player.id !== playerId);

  // Sind alle weg, steht die Lobby wieder für eine neue Runde bereit
  if (lobby.players.length === 0) lobby.status = 'waiting';
  return lobby;
}

export function startGame(lobbyId: string): LobbyState {
  const lobby = getLobby(lobbyId);
  if (lobby.status === 'running') throw new LobbyError('Das Spiel läuft bereits.');

  lobby.status = 'running';
  return lobby;
}
