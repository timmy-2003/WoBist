// Gemeinsame Typen für die Socket.IO-Kommunikation zwischen Frontend und Backend.
// Nur Typen: Die Imports werden beim Ausführen entfernt.

export type LobbyStatus = 'waiting' | 'running';

export interface LngLat {
  lng: number;
  lat: number;
}

export interface Player {
  id: string;
  name: string;
  /** Aktuelle Position, sehen alle in der Lobby. Das Versteck steht bewusst nicht hier. */
  position: LngLat | null;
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
  'game:start': (ack: (result: AckResult) => void) => void;
  /** Aktuelle Position setzen; der Server schickt danach `lobby:update` an alle */
  'player:setPosition': (position: LngLat, ack: (result: AckResult) => void) => void;
  /** Versteck setzen; bleibt auf dem Server und wird an niemanden weitergegeben */
  'player:setHidingSpot': (hidingSpot: LngLat, ack: (result: AckResult) => void) => void;
}
