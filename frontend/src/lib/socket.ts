import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '../../../shared/socket-events.ts';

// Läuft im Dev-Modus über den Vite-Proxy, im Deployment über nginx (/socket.io → Backend)
export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io();
