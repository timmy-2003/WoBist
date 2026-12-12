import { Router } from 'express';
import { healthRouter } from './health.ts';
import { poisRouter } from './pois.ts';

export const router = Router();

router.use('/health', healthRouter);
router.use('/pois', poisRouter);
