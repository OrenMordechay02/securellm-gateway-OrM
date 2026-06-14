import { createApp } from './app';
import { connectMongo } from './db/mongo';
import { connectRedis } from './db/redis';
import { env } from './config/env';
import { logger } from './lib/logger';

async function bootstrap(): Promise<void> {
  await Promise.all([connectMongo(), connectRedis()]);

  const app = createApp();
  app.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, 'SecureLLM Gateway listening');
  });
}

bootstrap().catch((err) => {
  logger.error({ err }, 'Fatal startup error');
  process.exit(1);
});
