// Gemeinsame Typen für die Socket.IO-Kommunikation zwischen Frontend und Backend.
// Nur Typen: Die Imports werden beim Ausführen entfernt.

/**
 * Ablauf einer Runde:
 * - `waiting`: Warteraum, Beitreten möglich
 * - `hiding`: alle setzen ihr Versteck; sobald alle eines haben, geht es weiter
 * - `running`: Suchphase
 * - `finished`: nur noch eine Person unentdeckt; `winnerId` ist gesetzt
 */
export type LobbyStatus = 'waiting' | 'hiding' | 'running' | 'finished';

export interface LngLat {
  lng: number;
  lat: number;
}

export interface Player {
  id: string;
  name: string;
  /** Aktuelle Position, sehen alle in der Lobby. Das Versteck steht bewusst nicht hier. */
  position: LngLat | null;
  /** Ob ein Versteck gesetzt ist (nicht wo) */
  hasHidingSpot: boolean;
  /** Versteck wurde gefunden, die Person ist aus der Runde ausgeschieden */
  eliminated: boolean;
}

export interface LobbySummary {
  id: string;
  name: string;
  status: LobbyStatus;
  playerCount: number;
}

export interface LobbyState {
  id: string;
  name: string;
  status: LobbyStatus;
  players: Player[];
  /** Gesetzt, sobald `status === 'finished'` und eine Person übrig ist */
  winnerId: string | null;
}

export type AckResult = { ok: true } | { ok: false; error: string };

export type JoinResult = { ok: true; lobby: LobbyState; playerId: string } | { ok: false; error: string };

export interface ServerToClientEvents {
  /** Übersicht aller Lobbies, an alle verbundenen Clients */
  'lobbies:update': (lobbies: LobbySummary[]) => void;
  /** Detailzustand einer Lobby, an alle Spieler*innen in dieser Lobby */
  'lobby:update': (lobby: LobbyState) => void;
}

export interface ClientToServerEvents {
  'lobby:join': (payload: { lobbyId: string; playerName: string }, ack: (result: JoinResult) => void) => void;
  'lobby:leave': () => void;
  /** Warteraum → Versteckphase */
  'game:start': (ack: (result: AckResult) => void) => void;
  /** Nach Rundenende zurück in den Warteraum, gleiche Spieler*innen */
  'game:restart': (ack: (result: AckResult) => void) => void;
  /** Aktuelle Position setzen; der Server schickt danach `lobby:update` an alle */
  'player:setPosition': (position: LngLat, ack: (result: AckResult) => void) => void;
  /**
   * Versteck setzen, nur in der Versteckphase. Bleibt auf dem Server und wird an niemanden
   * weitergegeben. Haben alle ein Versteck, beginnt die Suchphase.
   */
  'player:setHidingSpot': (hidingSpot: LngLat, ack: (result: AckResult) => void) => void;
}
