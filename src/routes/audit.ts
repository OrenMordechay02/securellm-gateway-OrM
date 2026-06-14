import { Router, Request, Response } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth';
import { queryAuditEntries } from '../audit/service';

const router = Router();

router.get('/', authenticate, requireAdmin, async (req: Request, res: Response): Promise<void> => {
  const since = req.query.since ? new Date(req.query.since as string) : undefined;
  const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 100;

  const entries = await queryAuditEntries(since, limit);
  res.json({ entries, count: entries.length });
});

export default router;
