import { fileURLToPath } from 'node:url';

export const config = {
  port: Number(process.env.PORT ?? 3000),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  databasePath:
    process.env.DATABASE_PATH ?? fileURLToPath(new URL('../../database/wobist.db', import.meta.url)),
};
