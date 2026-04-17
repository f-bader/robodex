import { afterEach, beforeAll, afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createTestApp, type TestContext } from './helpers';
import { aiLimiter, backupUploadLimiter, importLimiter } from '../src/middleware/rate-limit';

describe('Route-specific rate limits', () => {
  let ctx: TestContext;

  beforeAll(() => {
    ctx = createTestApp();
  });

  afterEach(() => {
    importLimiter.resetKey('user:1');
    backupUploadLimiter.resetKey('user:1');
    aiLimiter.resetKey('user:1');
  });

  afterAll(() => {
    ctx.cleanup();
  });

  it('limits repeated contact imports', async () => {
    for (let i = 0; i < 25; i++) {
      await request(ctx.app)
        .post('/api/contacts/import')
        .send({ contacts: [{ firstname: `Import-${i}` }] })
        .expect(201);
    }

    const blocked = await request(ctx.app)
      .post('/api/contacts/import')
      .send({ contacts: [{ firstname: 'Import-blocked' }] });

    expect(blocked.status).toBe(429);
  });

  it('limits repeated backup uploads', async () => {
    for (let i = 0; i < 10; i++) {
      await request(ctx.app)
        .post('/api/backups/upload');
    }

    const blocked = await request(ctx.app)
      .post('/api/backups/upload');

    expect(blocked.status).toBe(429);
  });

  it('limits repeated AI requests', async () => {
    for (let i = 0; i < 60; i++) {
      await request(ctx.app)
        .post('/api/dashboard/fun-facts');
    }

    const blocked = await request(ctx.app)
      .post('/api/dashboard/fun-facts');

    expect(blocked.status).toBe(429);
  });
});
