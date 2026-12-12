import { EventEmitter } from 'node:events';
import type { LobbyState, Player } from '../../../shared/socket-events.ts';

// Spiel-Ereignisse innerhalb des Backends. Wer auf den Spielverlauf reagieren will
// (Punkte, Statistik, Persistenz), hört hier mit, statt die Spiellogik in lobby/lobbies.ts zu ändern.
//
//   import { gameEvents } from '../game/events.ts';
//   gameEvents.on('player:found', ({ finderId, foundIds }) => { … });
//
// Spieler-IDs bleiben pro Browser-Tab gleich, auch nach einem Neuladen (siehe socket/sessions.ts).

export interface GameEventMap {
  /** Warteraum → Versteckphase */
  'game:started': [{ lobbyId: string; players: Player[] }];
  /** Ein Tipp hat ein oder mehrere Verstecke getroffen */
  'player:found': [{ lobbyId: string; finderId: string; foundIds: string[] }];
  /** Daneben getippt; bei `lives === 0` ist die Person ausgeschieden */
  'guess:missed': [{ lobbyId: string; playerId: string; lives: number }];
  /**
   * Nur noch eine Person (oder niemand) übrig. `players` und `result` sind Kopien vom Rundenende;
   * die Lobby selbst ist danach schon wieder im Warteraum.
   */
  'game:finished': [{ lobbyId: string; winnerId: string | null; players: Player[]; result: LobbyState }];
}

export const gameEvents = new EventEmitter<GameEventMap>();
