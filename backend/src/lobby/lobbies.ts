import type { LngLat, LobbyState, LobbySummary, Player } from '../../../shared/socket-events.ts';

// Lobbies liegen vorerst nur im Arbeitsspeicher und sind nach einem Neustart leer.
// Ablauf einer Runde: waiting → hiding → running → finished → (restart) waiting

const MAX_NAME_LENGTH = 20;
const DEFAULT_LOBBY_NAMES = ['Innere Stadt', 'Prater', 'Schönbrunn'];

export class LobbyError extends Error {}

interface Lobby extends LobbyState {
  /** Verstecke, Schlüssel ist die Spieler-ID. Gehen nie an die Clients. */
  hidingSpots: Map<string, LngLat>;
  /** Anzahl Spieler*innen beim Start der Suchphase; eine Runde allein endet nie (zum Testen) */
  playersAtStart: number;
}

const lobbies = new Map<string, Lobby>(
  DEFAULT_LOBBY_NAMES.map((name, index) => {
    const id = `lobby-${index + 1}`;
    return [
      id,
      { id, name, status: 'waiting', players: [], winnerId: null, hidingSpots: new Map(), playersAtStart: 0 },
    ];
  }),
);

function getLobby(lobbyId: string): Lobby {
  const lobby = lobbies.get(lobbyId);
  if (!lobby) throw new LobbyError('Diese Lobby gibt es nicht.');
  return lobby;
}

/** Öffentlicher Zustand ohne Verstecke, für `lobby:update` */
function toState({ id, name, status, players, winnerId }: Lobby): LobbyState {
  return { id, name, status, players, winnerId };
}

function resetRound(lobby: Lobby): void {
  lobby.status = 'waiting';
  lobby.winnerId = null;
  lobby.hidingSpots.clear();
  lobby.playersAtStart = 0;
  for (const player of lobby.players) {
    player.position = null;
    player.hasHidingSpot = false;
    player.eliminated = false;
  }
}

/**
 * Prüft nach jeder Änderung, ob die nächste Phase beginnt:
 * Versteckphase → Suchphase, wenn alle ein Versteck haben;
 * Suchphase → Ende, wenn nur noch eine Person unentdeckt ist.
 */
function advanceRound(lobby: Lobby): void {
  if (lobby.players.length === 0) {
    resetRound(lobby);
    return;
  }

  if (lobby.status === 'hiding' && lobby.players.every((player) => player.hasHidingSpot)) {
    lobby.status = 'running';
    lobby.playersAtStart = lobby.players.length;
  }

  if (lobby.status === 'running' && lobby.playersAtStart > 1) {
    const remaining = lobby.players.filter((player) => !player.eliminated);
    if (remaining.length <= 1) {
      lobby.status = 'finished';
      lobby.winnerId = remaining[0]?.id ?? null;
    }
  }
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
  if (lobby.status !== 'waiting') throw new LobbyError('In dieser Lobby läuft bereits ein Spiel.');
  if (lobby.players.some((player) => player.name.toLowerCase() === name.toLowerCase())) {
    throw new LobbyError('Dieser Name ist in der Lobby schon vergeben.');
  }

  const player: Player = { id: playerId, name, position: null, hasHidingSpot: false, eliminated: false };
  lobby.players.push(player);
  return toState(lobby);
}

export function leaveLobby(lobbyId: string, playerId: string): LobbyState {
  const lobby = getLobby(lobbyId);
  lobby.players = lobby.players.filter((player) => player.id !== playerId);
  lobby.hidingSpots.delete(playerId);

  // Wer geht, kann die Versteckphase beenden (alle Übrigen fertig) oder die Runde (nur noch eine Person)
  advanceRound(lobby);
  return toState(lobby);
}

export function startGame(lobbyId: string): LobbyState {
  const lobby = getLobby(lobbyId);
  if (lobby.status !== 'waiting') throw new LobbyError('Das Spiel läuft bereits.');

  lobby.status = 'hiding';
  return toState(lobby);
}

export function restartGame(lobbyId: string): LobbyState {
  const lobby = getLobby(lobbyId);
  if (lobby.status !== 'finished') throw new LobbyError('Die Runde ist noch nicht vorbei.');

  resetRound(lobby);
  return toState(lobby);
}

function getPlayer(lobby: Lobby, playerId: string): Player {
  const player = lobby.players.find((candidate) => candidate.id === playerId);
  if (!player) throw new LobbyError('Du bist nicht in dieser Lobby.');
  return player;
}

function parseLngLat(raw: unknown): LngLat {
  const { lng, lat } = (raw ?? {}) as Record<string, unknown>;
  const valid =
    typeof lng === 'number' &&
    typeof lat === 'number' &&
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    Math.abs(lng) <= 180 &&
    Math.abs(lat) <= 90;

  if (!valid) throw new LobbyError('Ungültige Koordinaten.');
  return { lng, lat };
}

export function setPosition(lobbyId: string, playerId: string, rawPosition: unknown): LobbyState {
  const lobby = getLobby(lobbyId);
  if (lobby.status !== 'hiding' && lobby.status !== 'running') {
    throw new LobbyError('Das Spiel hat noch nicht begonnen.');
  }

  getPlayer(lobby, playerId).position = parseLngLat(rawPosition);
  return toState(lobby);
}

export function setHidingSpot(lobbyId: string, playerId: string, rawHidingSpot: unknown): LobbyState {
  const lobby = getLobby(lobbyId);
  if (lobby.status !== 'hiding') throw new LobbyError('Verstecke können nur in der Versteckphase gesetzt werden.');

  const player = getPlayer(lobby, playerId);
  // Gesperrt, sonst könnte man das Versteck nach einer Frage einfach verschieben
  if (player.hasHidingSpot) throw new LobbyError('Dein Versteck ist bereits gesetzt.');

  lobby.hidingSpots.set(playerId, parseLngLat(rawHidingSpot));
  player.hasHidingSpot = true;
  advanceRound(lobby);
  return toState(lobby);
}
