import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { app } from './app.ts';
import { config } from './config.ts';
import { db } from './db.ts';
import { migrate } from './migrate.ts';
import { seed } from './seeds/index.ts';
import { registerSocketHandlers, type GameServer } from './socket/index.ts';

migrate(db);
seed(db);

const httpServer = createServer(app);

const io: GameServer = new Server(httpServer, {
  cors: { origin: config.corsOrigin },
});
registerSocketHandlers(io);

httpServer.listen(config.port, () => {
  console.log(`Backend läuft auf http://localhost:${config.port}`);
});
