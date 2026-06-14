import { Router, Request, Response } from 'express';
import { isMongoConnected } from '../db/mongo';
import { isRedisConnected } from '../db/redis';
import { providerStatus } from '../providers';

const router = Router();

router.get('/', (_req: Request, res: Response) => {
  const mongo = isMongoConnected();
  const redisOk = isRedisConnected();
  const providers = providerStatus();
  const status = mongo && redisOk ? 'ok' : 'degraded';

  res.status(status === 'ok' ? 200 : 503).json({
    status,
    dependencies: { mongo, redis: redisOk },
    providers,
  });
});

export default router;
