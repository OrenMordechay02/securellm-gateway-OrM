import { describe, it, expect, beforeAll } from 'vitest';
import express from 'express';
import request from 'supertest';
import { createHash } from 'crypto';

// We import the factory directly to avoid DB connections in unit tests
// auth middleware is a pure function over env vars

function sha256(s: string) {
  return createHash('sha256').update(s).digest('hex');
}

const ADMIN_KEY = 'test-admin-secret';
const CLIENT_KEY = 'test-client-secret';

// Stub env before importing auth
process.env.ADMIN_API_KEYS = sha256(ADMIN_KEY);
process.env.CLIENT_API_KEYS = sha256(CLIENT_KEY);
process.env.MONGODB_URI = 'mongodb://localhost:27017/test';
process.env.REDIS_URL = 'redis://localhost:6379';

describe('auth middleware', async () => {
  const { authenticate, requireAdmin } = await import('../src/middleware/auth');

  const app = express();
  app.use(express.json());
  app.get('/test', authenticate, (_req, res) => res.json({ ok: true }));
  app.get('/admin', authenticate, requireAdmin, (_req, res) => res.json({ ok: true }));

  it('rejects missing key with 401', async () => {
    const res = await request(app).get('/test');
    expect(res.status).toBe(401);
  });

  it('rejects invalid key with 401', async () => {
    const res = await request(app).get('/test').set('x-api-key', 'wrong');
    expect(res.status).toBe(401);
  });

  it('accepts client key', async () => {
    const res = await request(app).get('/test').set('x-api-key', CLIENT_KEY);
    expect(res.status).toBe(200);
  });

  it('accepts admin key', async () => {
    const res = await request(app).get('/test').set('x-api-key', ADMIN_KEY);
    expect(res.status).toBe(200);
  });

  it('blocks client from admin route with 403', async () => {
    const res = await request(app).get('/admin').set('x-api-key', CLIENT_KEY);
    expect(res.status).toBe(403);
  });

  it('allows admin on admin route', async () => {
    const res = await request(app).get('/admin').set('x-api-key', ADMIN_KEY);
    expect(res.status).toBe(200);
  });
});
