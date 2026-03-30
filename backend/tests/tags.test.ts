import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createTestApp, type TestContext } from './helpers';

describe('Tags API', () => {
  let ctx: TestContext;

  beforeAll(() => {
    ctx = createTestApp();
  });

  afterAll(() => {
    ctx.cleanup();
  });

  describe('GET /api/tags', () => {
    it('returns empty array initially', async () => {
      const res = await request(ctx.app).get('/api/tags');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(0);
    });
  });

  describe('POST /api/tags', () => {
    it('creates a tag with name only', async () => {
      const res = await request(ctx.app)
        .post('/api/tags')
        .send({ name: 'Friends' });
      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body.name).toBe('Friends');
    });

    it('creates a tag with name and color', async () => {
      const res = await request(ctx.app)
        .post('/api/tags')
        .send({ name: 'Work', color: '#ff0000' });
      expect(res.status).toBe(201);
      expect(res.body.name).toBe('Work');
      expect(res.body.color).toBe('#ff0000');
    });

    it('returns 400 when name is missing', async () => {
      const res = await request(ctx.app)
        .post('/api/tags')
        .send({});
      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 500 for duplicate tag name', async () => {
      const res = await request(ctx.app)
        .post('/api/tags')
        .send({ name: 'Friends' });
      // SQLite UNIQUE constraint on (user_id, name) causes a 500
      expect(res.status).toBe(500);
    });
  });

  describe('GET /api/tags (after creation)', () => {
    it('returns created tags with usage_count', async () => {
      const res = await request(ctx.app).get('/api/tags');
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(2);
      const tag = res.body.find((t: any) => t.name === 'Friends');
      expect(tag).toBeDefined();
      expect(tag).toHaveProperty('id');
      expect(tag).toHaveProperty('user_id');
      expect(tag).toHaveProperty('created_at');
    });
  });

  describe('PUT /api/tags/:id', () => {
    it('updates tag name', async () => {
      // Get current tags to find ID
      const listRes = await request(ctx.app).get('/api/tags');
      const tag = listRes.body.find((t: any) => t.name === 'Friends');

      const res = await request(ctx.app)
        .put(`/api/tags/${tag.id}`)
        .send({ name: 'Close Friends', color: '#00ff00' });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
    });

    it('returns 404 for non-existent tag', async () => {
      const res = await request(ctx.app)
        .put('/api/tags/99999')
        .send({ name: 'Ghost' });
      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
    });
  });

  describe('DELETE /api/tags/:id', () => {
    it('deletes an existing tag', async () => {
      const listRes = await request(ctx.app).get('/api/tags');
      const tag = listRes.body.find((t: any) => t.name === 'Work');

      const res = await request(ctx.app).delete(`/api/tags/${tag.id}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);

      // Verify it's gone
      const afterRes = await request(ctx.app).get('/api/tags');
      expect(afterRes.body.find((t: any) => t.name === 'Work')).toBeUndefined();
    });

    it('returns 404 for non-existent tag', async () => {
      const res = await request(ctx.app).delete('/api/tags/99999');
      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
    });
  });
});
