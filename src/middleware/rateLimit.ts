import { Request, Response, NextFunction } from 'express';
import { redis } from '../db/redis';
import { env } from '../config/env';

export async function rateLimit(req: Request, res: Response, next: NextFunction): Promise<void> {
  const key = req.headers['x-api-key'] as string;
  const redisKey = `rl:${key}`;
  const now = Date.now();
  const windowMs = 60_000;
  const limit = env.RATE_LIMIT_PER_MINUTE;

  try {
    // Sliding window via sorted set
    const pipeline = redis.pipeline();
    pipeline.zremrangebyscore(redisKey, 0, now - windowMs);
    pipeline.zadd(redisKey, now, `${now}-${Math.random()}`);
    pipeline.zcard(redisKey);
    pipeline.pexpire(redisKey, windowMs);

    const results = await pipeline.exec();
    const count = results?.[2]?.[1] as number;

    if (count > limit) {
      res.status(429).json({ error: 'Rate limit exceeded', retryAfterMs: windowMs });
      return;
    }
  } catch {
    // Redis unavailable — fail open to avoid blocking all traffic
  }

  next();
}
