import { randomUUID } from 'node:crypto';
import { config } from '../config.ts';

// Spieler-Identität über Verbindungen hinweg. Der Client schickt beim Verbinden ein geheimes Token
// (pro Browser-Tab in sessionStorage, siehe frontend/src/lib/socket.ts); daraus wird immer dieselbe
// Spieler-ID. Die Spieler-ID steht im LobbyState und ist für alle sichtbar, das Token nie.
//
// Bricht die Verbindung ab (Neuladen, Funkloch), bleibt die Person noch `reconnectGraceMs` in ihrer Lobby.

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

const playerIdsByToken = new Map<string, string>();
const openConnections = new Map<string, number>();
const removalTimers = new Map<string, ReturnType<typeof setTimeout>>();

/** Spieler-ID zum Token; ohne gültiges Token eine neue ID pro Verbindung (wie früher die Socket-ID) */
export function playerIdForToken(token: unknown): string {
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) return randomUUID();

  let playerId = playerIdsByToken.get(token);
  if (!playerId) {
    playerId = randomUUID();
    playerIdsByToken.set(token, playerId);
  }
  return playerId;
}

/** Neue Verbindung: eine geplante Entfernung entfällt */
export function connectionOpened(playerId: string): void {
  openConnections.set(playerId, (openConnections.get(playerId) ?? 0) + 1);
  clearTimeout(removalTimers.get(playerId));
  removalTimers.delete(playerId);
}

/** Letzte Verbindung der Person zu: nach der Kulanzzeit `onExpired`, außer sie verbindet sich vorher neu */
export function connectionClosed(playerId: string, onExpired: () => void): void {
  const remaining = (openConnections.get(playerId) ?? 1) - 1;
  if (remaining > 0) {
    openConnections.set(playerId, remaining);
    return;
  }
  openConnections.delete(playerId);

  const timer = setTimeout(() => {
    removalTimers.delete(playerId);
    onExpired();
  }, config.reconnectGraceMs);
  // Ein offener Timer soll weder Tests noch das Beenden des Servers aufhalten
  timer.unref();
  removalTimers.set(playerId, timer);
}
