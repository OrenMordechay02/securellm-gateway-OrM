import { Request, Response, NextFunction } from 'express';
import { timingSafeEqual } from 'crypto';
import { sha256 } from '../lib/hash';
import { env } from '../config/env';

export type Role = 'client' | 'admin';

export interface AuthenticatedRequest extends Request {
  apiKeyRole: Role;
  correlationId: string;
}

function safeCompare(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a, 'hex');
    const bufB = Buffer.from(b, 'hex');
    if (bufA.length !== bufB.length) return false;
    return timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

function matchesAny(keyHash: string, haystack: string): boolean {
  return haystack
    .split(',')
    .map((h) => h.trim())
    .some((h) => safeCompare(keyHash, h));
}

export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const raw = req.headers['x-api-key'];
  if (!raw || typeof raw !== 'string') {
    res.status(401).json({ error: 'Missing API key' });
    return;
  }

  const keyHash = sha256(raw);

  if (matchesAny(keyHash, env.ADMIN_API_KEYS)) {
    (req as AuthenticatedRequest).apiKeyRole = 'admin';
    next();
    return;
  }

  if (matchesAny(keyHash, env.CLIENT_API_KEYS)) {
    (req as AuthenticatedRequest).apiKeyRole = 'client';
    next();
    return;
  }

  res.status(401).json({ error: 'Invalid API key' });
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if ((req as AuthenticatedRequest).apiKeyRole !== 'admin') {
    res.status(403).json({ error: 'Admin access required' });
    return;
  }
  next();
}
