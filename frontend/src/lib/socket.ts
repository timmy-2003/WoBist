import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '../../../shared/socket-events.ts';

const TOKEN_KEY = 'wobist:playerToken';

/**
 * Geheimes Token pro Browser-Tab. Es überlebt ein Neuladen, daher erkennt der Server die Person wieder
 * (backend/src/socket/sessions.ts). sessionStorage statt localStorage: Zwei Tabs sind zwei Personen.
 */
function playerToken(): string {
  const stored = sessionStorage.getItem(TOKEN_KEY);
  if (stored) return stored;

  // getRandomValues statt randomUUID: funktioniert auch ohne HTTPS, z. B. über http://<IP> im LAN
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  const token = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  sessionStorage.setItem(TOKEN_KEY, token);
  return token;
}

// Läuft im Dev-Modus über den Vite-Proxy, im Deployment über nginx (/socket.io → Backend)
export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io({ auth: { playerToken: playerToken() } });
