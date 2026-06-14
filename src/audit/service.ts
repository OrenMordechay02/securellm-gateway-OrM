import { AuditModel } from './model';
import { logger } from '../lib/logger';

export async function createAuditEntry(input: Record<string, unknown>): Promise<void> {
  try {
    await AuditModel.create(input);
  } catch (err) {
    logger.error({ err }, 'Failed to write audit entry');
  }
}

export async function queryAuditEntries(
  since?: Date,
  limit = 100,
): Promise<Record<string, unknown>[]> {
  const filter = since ? { timestamp: { $gte: since } } : {};
  return AuditModel.find(filter).sort({ timestamp: -1 }).limit(Math.min(limit, 500)).lean() as Promise<Record<string, unknown>[]>;
}
