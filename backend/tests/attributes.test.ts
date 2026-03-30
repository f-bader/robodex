import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createTestApp, type TestContext } from './helpers';

describe('Attributes API', () => {
  let ctx: TestContext;

  beforeAll(() => {
    ctx = createTestApp();
  });

  afterAll(() => {
    ctx.cleanup();
  });

  describe('GET /api/attributes', () => {
    it('returns empty array initially', async () => {
      const res = await request(ctx.app).get('/api/attributes');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(0);
    });
  });

  describe('POST /api/attributes', () => {
    it('creates an attribute with name', async () => {
      const res = await request(ctx.app)
        .post('/api/attributes')
        .send({ name: 'Developer' });
      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body.name).toBe('Developer');
    });

    it('creates another attribute', async () => {
      const res = await request(ctx.app)
        .post('/api/attributes')
        .send({ name: 'Designer' });
      expect(res.status).toBe(201);
      expect(res.body.name).toBe('Designer');
    });

    it('returns 400 when name is missing', async () => {
      const res = await request(ctx.app)
        .post('/api/attributes')
        .send({});
      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 500 for duplicate attribute name', async () => {
      const res = await request(ctx.app)
        .post('/api/attributes')
        .send({ name: 'Developer' });
      expect(res.status).toBe(500);
    });
  });

  describe('GET /api/attributes (after creation)', () => {
    it('returns created attributes', async () => {
      const res = await request(ctx.app).get('/api/attributes');
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(2);
      const attr = res.body.find((a: any) => a.name === 'Developer');
      expect(attr).toBeDefined();
      expect(attr).toHaveProperty('id');
      expect(attr).toHaveProperty('user_id');
      expect(attr).toHaveProperty('created_at');
    });
  });

  describe('PUT /api/attributes/:id', () => {
    it('updates attribute name', async () => {
      const listRes = await request(ctx.app).get('/api/attributes');
      const attr = listRes.body.find((a: any) => a.name === 'Developer');

      const res = await request(ctx.app)
        .put(`/api/attributes/${attr.id}`)
        .send({ name: 'Senior Developer' });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
    });

    it('returns 404 for non-existent attribute', async () => {
      const res = await request(ctx.app)
        .put('/api/attributes/99999')
        .send({ name: 'Ghost' });
      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
    });
  });

  describe('DELETE /api/attributes/:id', () => {
    it('deletes an existing attribute', async () => {
      const listRes = await request(ctx.app).get('/api/attributes');
      const attr = listRes.body.find((a: any) => a.name === 'Designer');

      const res = await request(ctx.app).delete(`/api/attributes/${attr.id}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);

      // Verify it's gone
      const afterRes = await request(ctx.app).get('/api/attributes');
      expect(afterRes.body.find((a: any) => a.name === 'Designer')).toBeUndefined();
    });

    it('returns 404 for non-existent attribute', async () => {
      const res = await request(ctx.app).delete('/api/attributes/99999');
      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
    });
  });
});
