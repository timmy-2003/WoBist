import { Router } from 'express';
import { db } from '../db.ts';

export const healthRouter = Router();

healthRouter.get('/', (req, res) => {
  try {
    db.prepare('SELECT 1').get();
    res.json({ status: 'ok', db: 'ok' });
  } catch {
    res.status(503).json({ status: 'degraded', db: 'unreachable' });
  }
});
