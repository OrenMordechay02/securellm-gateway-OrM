import Redis from 'ioredis';
import { env } from '../config/env';
import { logger } from '../lib/logger';

export const redis = new Redis(env.REDIS_URL, {
  lazyConnect: true,
  maxRetriesPerRequest: 1,
});

redis.on('error', (err) => logger.error({ err }, 'Redis error'));

export async function connectRedis(): Promise<void> {
  try {
    await redis.connect();
    logger.info('Redis connected');
  } catch (err) {
    logger.error({ err }, 'Redis connection failed');
  }
}

export function isRedisConnected(): boolean {
  return redis.status === 'ready';
}
