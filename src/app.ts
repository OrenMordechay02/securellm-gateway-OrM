import express from 'express';
import { correlationMiddleware } from './lib/logger';
import healthzRouter from './routes/healthz';
import chatRouter from './routes/chat';
import auditRouter from './routes/audit';

export function createApp(): express.Application {
  const app = express();

  app.use(express.json());
  app.use(correlationMiddleware);

  app.use('/healthz', healthzRouter);
  app.use('/v1/chat', chatRouter);
  app.use('/v1/audit', auditRouter);

  return app;
}
