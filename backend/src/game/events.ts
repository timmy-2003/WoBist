import { EventEmitter } from 'node:events';
import type { Player } from '../../../shared/socket-events.ts';

// Spiel-Ereignisse innerhalb des Backends. Wer auf den Spielverlauf reagieren will
// (Punkte, Statistik, Persistenz), hört hier mit, statt die Spiellogik in lobby/lobbies.ts zu ändern.
//
//   import { gameEvents } from '../game/events.ts';
//   gameEvents.on('player:found', ({ finderId, foundIds }) => { … });
//
// Spieler-IDs sind derzeit Socket-IDs.

export interface GameEventMap {
  /** Warteraum → Versteckphase */
  'game:started': [{ lobbyId: string; players: Player[] }];
  /** Ein Tipp hat ein oder mehrere Verstecke getroffen */
  'player:found': [{ lobbyId: string; finderId: string; foundIds: string[] }];
  /** Daneben getippt; bei `lives === 0` ist die Person ausgeschieden */
  'guess:missed': [{ lobbyId: string; playerId: string; lives: number }];
  /** Nur noch eine Person (oder niemand) übrig */
  'game:finished': [{ lobbyId: string; winnerId: string | null; players: Player[] }];
}

export const gameEvents = new EventEmitter<GameEventMap>();
