import express, { type ErrorRequestHandler } from 'express';
import cors from 'cors';
import { config } from './config.ts';
import { router } from './routes/index.ts';

export const app = express();

app.use(cors({ origin: config.corsOrigin }));
app.use(express.json());

app.use('/api', router);

const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Interner Serverfehler' });
};
app.use(errorHandler);
