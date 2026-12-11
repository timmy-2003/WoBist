import { io } from 'socket.io-client';

// Läuft im Dev-Modus über den Vite-Proxy, im Deployment über nginx (/socket.io → Backend)
export const socket = io({ autoConnect: false });
