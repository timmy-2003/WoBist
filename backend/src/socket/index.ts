import type { Server } from 'socket.io';

export function registerSocketHandlers(io: Server): void {
  io.on('connection', (socket) => {
    console.log(`Socket verbunden: ${socket.id}`);

    socket.on('lobby:join', (gameCode: string) => {
      socket.join(`game:${gameCode}`);
      socket.to(`game:${gameCode}`).emit('lobby:player-joined', { socketId: socket.id });
    });

    socket.on('disconnect', () => {
      console.log(`Socket getrennt: ${socket.id}`);
    });
  });
}
