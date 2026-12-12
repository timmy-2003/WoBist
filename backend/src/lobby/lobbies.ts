import { randomUUID } from 'node:crypto';
import type { LngLat, LobbyState, LobbyStatus, LobbySummary, Player } from '../../../shared/socket-events.ts';
import { config } from '../config.ts';
import { gameEvents } from '../game/events.ts';
import { distanceMeters } from '../geo.ts';
import { isInVienna } from '../vienna.ts';

// Lobbies liegen vorerst nur im Arbeitsspeicher und sind nach einem Neustart leer.

const MAX_NAME_LENGTH = 20;
const MAX_LIVES = 3;
const MIN_PLAYERS_TO_START = 2;
const LOBBY_COUNT = 3;

export class LobbyError extends Error {}

const lobbies = new Map<string, LobbyState>(
  Array.from({ length: LOBBY_COUNT }, (_, index) => {
    const id = `lobby-${index + 1}`;
    return [
      id,
      {
        id,
        name: `Lobby ${index + 1}`,
        status: 'waiting',
        players: [],
        guesses: [],
        guessRadiusMeters: config.guessRadiusMeters,
        winnerName: null,
        gameId: '',
      },
    ];
  }),
);

// Verstecke getrennt vom LobbyState, denn der geht an alle Spieler*innen. Schlüssel ist die Spieler-ID.
const hidingSpots = new Map<string, LngLat>();

function getLobby(lobbyId: string): LobbyState {
  const lobby = lobbies.get(lobbyId);
  if (!lobby) throw new LobbyError('Diese Lobby gibt es nicht.');
  return lobby;
}

function getPlayer(lobby: LobbyState, playerId: string): Player {
  const player = lobby.players.find((candidate) => candidate.id === playerId);
  if (!player) throw new LobbyError('Du bist nicht in dieser Lobby.');
  return player;
}

function requireStatus(lobby: LobbyState, ...allowed: LobbyStatus[]): void {
  if (!allowed.includes(lobby.status)) throw new LobbyError('Das ist in dieser Spielphase nicht möglich.');
}

function requireActive(player: Player): void {
  if (player.eliminated) throw new LobbyError('Du bist bereits ausgeschieden.');
}

export function parseLngLat(raw: unknown): LngLat {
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

/** Gespielt wird nur in Wien; `message` sagt, was außerhalb lag */
function requireInVienna(point: LngLat, message: string): LngLat {
  if (!isInVienna(point)) throw new LobbyError(message);
  return point;
}

/** Zurück in den Warteraum: gleiche Spieler*innen, Verstecke, Positionen, Leben und Tipps zurückgesetzt */
function resetRound(lobby: LobbyState): void {
  for (const player of lobby.players) {
    hidingSpots.delete(player.id);
    player.position = null;
    player.hasHidingSpot = false;
    player.lives = MAX_LIVES;
    player.eliminated = false;
  }
  lobby.status = 'waiting';
  lobby.guesses = [];
  lobby.winnerName = null;
}

/**
 * Wechselt in die nächste Phase, sobald deren Bedingung erfüllt ist. Bei Spielende geht das Ergebnis
 * als Kopie über `game:finished` hinaus, und die Lobby ist sofort wieder im Warteraum und offen für neue Leute.
 */
function advancePhase(lobby: LobbyState): void {
  if (lobby.status === 'hiding' && lobby.players.every((player) => player.hasHidingSpot)) {
    lobby.status = 'seeking';
  }
  if (lobby.status === 'seeking') {
    const remaining = lobby.players.filter((player) => !player.eliminated);
    if (remaining.length <= 1) {
      const result: LobbyState = structuredClone({ ...lobby, status: 'finished', winnerName: remaining[0]?.name ?? null });
      gameEvents.emit('game:finished', {
        lobbyId: lobby.id,
        winnerId: remaining[0]?.id ?? null,
        players: result.players,
        result,
      });
      resetRound(lobby);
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

  lobby.players.push({
    id: playerId,
    name,
    position: null,
    hasHidingSpot: false,
    lives: MAX_LIVES,
    eliminated: false,
  });
  return lobby;
}

export function leaveLobby(lobbyId: string, playerId: string): LobbyState {
  const lobby = getLobby(lobbyId);
  lobby.players = lobby.players.filter((player) => player.id !== playerId);
  hidingSpots.delete(playerId);

  if (lobby.players.length === 0) {
    // Sind alle weg, steht die Lobby wieder für eine neue Runde bereit
    resetRound(lobby);
  } else {
    // Wer geht, kann die letzte fehlende Person beim Verstecken oder der letzte Gegner gewesen sein
    advancePhase(lobby);
  }
  return lobby;
}

export function startGame(lobbyId: string): LobbyState {
  const lobby = getLobby(lobbyId);
  if (lobby.status !== 'waiting') throw new LobbyError('Das Spiel läuft bereits.');
  if (lobby.players.length < MIN_PLAYERS_TO_START) {
    throw new LobbyError(`Zum Starten braucht es mindestens ${MIN_PLAYERS_TO_START} Spieler*innen.`);
  }

  lobby.status = 'hiding';
  lobby.gameId = randomUUID();
  gameEvents.emit('game:started', { lobbyId: lobby.id, players: lobby.players });
  return lobby;
}

/** Lobby, in der die Person gerade ist; null, wenn in keiner */
export function findLobbyOfPlayer(playerId: string): LobbyState | null {
  return [...lobbies.values()].find((lobby) => lobby.players.some((player) => player.id === playerId)) ?? null;
}

/** Das eigene Versteck, nur für die Person selbst (z. B. nach einem Neuladen) */
export function getHidingSpot(playerId: string): LngLat | null {
  return hidingSpots.get(playerId) ?? null;
}

export function setPosition(lobbyId: string, playerId: string, rawPosition: unknown): LobbyState {
  const lobby = getLobby(lobbyId);
  requireStatus(lobby, 'hiding', 'seeking');
  getPlayer(lobby, playerId).position = requireInVienna(parseLngLat(rawPosition), 'Deine Position muss in Wien liegen.');
  return lobby;
}

export function setHidingSpot(lobbyId: string, playerId: string, rawHidingSpot: unknown): LobbyState {
  const lobby = getLobby(lobbyId);
  const player = getPlayer(lobby, playerId);
  // Gesperrt, sonst könnte man das Versteck nach einer Frage einfach verschieben
  if (player.hasHidingSpot) throw new LobbyError('Dein Versteck ist bereits gesetzt.');
  requireStatus(lobby, 'hiding');

  hidingSpots.set(playerId, requireInVienna(parseLngLat(rawHidingSpot), 'Dein Versteck muss in Wien liegen.'));
  player.hasHidingSpot = true;
  advancePhase(lobby);
  return lobby;
}

export function guess(
  lobbyId: string,
  playerId: string,
  rawPosition: unknown,
): { lobby: LobbyState; foundPlayerNames: string[]; lives: number } {
  const lobby = getLobby(lobbyId);
  requireStatus(lobby, 'seeking');
  const player = getPlayer(lobby, playerId);
  requireActive(player);
  // Vor dem Abzug eines Lebens prüfen: Ein Tipp außerhalb Wiens kostet nichts
  const position = requireInVienna(parseLngLat(rawPosition), 'Tipps gehen nur innerhalb von Wien.');

  // Ein Tipp kann mehrere Verstecke treffen, wenn sie nah beieinander liegen
  const found = lobby.players.filter((other) => {
    const hidingSpot = hidingSpots.get(other.id);
    return (
      other.id !== playerId &&
      !other.eliminated &&
      hidingSpot !== undefined &&
      distanceMeters(position, hidingSpot) <= lobby.guessRadiusMeters
    );
  });

  if (found.length > 0) {
    for (const other of found) other.eliminated = true;
    player.lives = MAX_LIVES;
    gameEvents.emit('player:found', { lobbyId, finderId: playerId, foundIds: found.map((other) => other.id) });
  } else {
    player.lives -= 1;
    if (player.lives === 0) player.eliminated = true;
    gameEvents.emit('guess:missed', { lobbyId, playerId, lives: player.lives });
  }

  const foundPlayerNames = found.map((other) => other.name);
  lobby.guesses.push({ playerName: player.name, position, foundPlayerNames });
  advancePhase(lobby);
  return { lobby, foundPlayerNames, lives: player.lives };
}

export interface QuestionContext {
  lobby: LobbyState;
  asker: Player;
  /** Eigenes Versteck, z. B. für „Liegt ein Versteck im selben Bezirk wie meins?“ */
  ownHidingSpot: LngLat;
  /** Verstecke aller anderen, die noch im Spiel sind; nie leer */
  otherHidingSpots: LngLat[];
}

/** Für Fragen: fragende Person, ihr Versteck und die Verstecke aller anderen, die noch im Spiel sind */
export function getQuestionContext(lobbyId: string, askerId: string): QuestionContext {
  const lobby = getLobby(lobbyId);
  requireStatus(lobby, 'seeking');
  const asker = getPlayer(lobby, askerId);
  requireActive(asker);

  const otherHidingSpots = lobby.players
    .filter((player) => player.id !== askerId && !player.eliminated)
    .map((player) => hidingSpots.get(player.id))
    .filter((hidingSpot) => hidingSpot !== undefined);
  if (otherHidingSpots.length === 0) throw new LobbyError('Es gibt keine Verstecke mehr zu suchen.');
  const ownHidingSpot = hidingSpots.get(askerId);
  // In der Suchphase haben alle ein Versteck; fehlt es, ist der Zustand kaputt
  if (!ownHidingSpot) throw new Error(`Versteck von ${askerId} fehlt in der Suchphase`);
  return { lobby, asker, ownHidingSpot, otherHidingSpots };
}
