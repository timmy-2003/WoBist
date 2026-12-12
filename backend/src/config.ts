import { fileURLToPath } from 'node:url';

export const config = {
  port: Number(process.env.PORT ?? 3000),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  /** So nah muss ein Tipp an einem Versteck liegen, damit er trifft */
  guessRadiusMeters: Number(process.env.GUESS_RADIUS_METERS ?? 100),
  /** So lange bleibt man nach einem Verbindungsabbruch (z. B. Neuladen) in der Lobby, bevor man entfernt wird */
  reconnectGraceMs: Number(process.env.RECONNECT_GRACE_SECONDS ?? 120) * 1000,
  databasePath:
    process.env.DATABASE_PATH ?? fileURLToPath(new URL('../../database/wobist.db', import.meta.url)),
};
