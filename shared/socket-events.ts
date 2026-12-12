// Gemeinsame Typen für die Socket.IO-Kommunikation zwischen Frontend und Backend.
// Nur Typen: Die Imports werden beim Ausführen entfernt.
//
// Diese Datei ändern viele Leute: neue Events am Ende des jeweiligen Abschnitts ergänzen,
// Fragentypen gehören nach shared/questions.ts.

import type { Answer, Question } from './questions.ts';

export type * from './questions.ts';

/**
 * waiting: Warteraum · hiding: alle setzen ihr Versteck · seeking: Fragen und Tipps.
 * finished hat nur das Rundenergebnis (`game:finished`); die Lobby selbst ist danach sofort wieder `waiting`.
 */
export type LobbyStatus = 'waiting' | 'hiding' | 'seeking' | 'finished';

export interface LngLat {
  lng: number;
  lat: number;
}

export interface Player {
  id: string;
  name: string;
  /** Aktuelle Position, sehen alle in der Lobby. Das Versteck steht bewusst nicht hier. */
  position: LngLat | null;
  /** Nur ob, nicht wo: zeigt in der Versteckphase, auf wen noch gewartet wird */
  hasHidingSpot: boolean;
  lives: number;
  /** Gefunden worden oder alle Leben verloren */
  eliminated: boolean;
}

/** Ein Tipp auf ein Versteck. Alle in der Lobby sehen alle Tipps. */
export interface Guess {
  playerName: string;
  position: LngLat;
  /** Leer heißt daneben: im Treffer-Radius liegt kein Versteck */
  foundPlayerNames: string[];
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
  guesses: Guess[];
  /** So nah muss ein Tipp an einem Versteck liegen, damit er trifft */
  guessRadiusMeters: number;
  winnerName: string | null;
  /**
   * Zufällige ID der Runde, neu bei jedem Spielstart; leer vor der ersten Runde. Unterscheidet Runden
   * auch über Server-Neustarts hinweg, z. B. für im Browser gemerkte Antworten (ein Zähler finge wieder bei 1 an).
   */
  gameId: string;
}

/** Was eine Person nach dem Neuladen braucht, um weiterzuspielen */
export interface PlayerSession {
  lobby: LobbyState;
  playerId: string;
  /** Das eigene Versteck; geht nur an die Person selbst */
  hidingSpot: LngLat | null;
}

export type AckResult = { ok: true } | { ok: false; error: string };

export type JoinResult = { ok: true; lobby: LobbyState; playerId: string } | { ok: false; error: string };

/** session: null, wenn die Person in keiner Lobby (mehr) ist */
export type ResumeResult = { ok: true; session: PlayerSession | null } | { ok: false; error: string };

export type GuessResult = { ok: true; foundPlayerNames: string[]; lives: number } | { ok: false; error: string };

export type QuestionResult =
  /** hidingSpotCount: Anzahl der Verstecke, auf die sich die Antwort bezieht. Scheidet jemand aus, ist sie veraltet. */
  | { ok: true; answer: Answer; hidingSpotCount: number }
  | { ok: false; error: string };

export interface ServerToClientEvents {
  /** Übersicht aller Lobbies, an alle verbundenen Clients */
  'lobbies:update': (lobbies: LobbySummary[]) => void;
  /** Detailzustand einer Lobby, an alle Spieler*innen in dieser Lobby */
  'lobby:update': (lobby: LobbyState) => void;
  /** Rundenergebnis an alle in der Lobby; die Lobby ist danach schon wieder im Warteraum */
  'game:finished': (result: LobbyState) => void;
}

export interface ClientToServerEvents {
  'lobby:join': (payload: { lobbyId: string; playerName: string }, ack: (result: JoinResult) => void) => void;
  'lobby:leave': () => void;
  /** Warteraum → Versteckphase */
  'game:start': (ack: (result: AckResult) => void) => void;
  /** Aktuelle Position setzen; der Server schickt danach `lobby:update` an alle */
  'player:setPosition': (position: LngLat, ack: (result: AckResult) => void) => void;
  /** Versteck setzen, nur einmal; die Koordinaten bleiben auf dem Server */
  'player:setHidingSpot': (hidingSpot: LngLat, ack: (result: AckResult) => void) => void;
  'game:guess': (position: LngLat, ack: (result: GuessResult) => void) => void;
  /** Die Antwort geht nur an die fragende Person */
  'question:ask': (question: Question, ack: (result: QuestionResult) => void) => void;
  /** Nach dem Verbinden: eigene Sitzung abholen, z. B. nach einem Neuladen der Seite */
  'session:resume': (ack: (result: ResumeResult) => void) => void;
}
