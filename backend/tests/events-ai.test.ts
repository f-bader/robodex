import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import request from 'supertest';
import { createTestApp, createContact, createEvent, type TestContext } from './helpers';
import { getDatabase } from '../src/models/database';
import { encryptSecret } from '../src/utils/secret-crypto';

/**
 * Helper: configure LLM settings so AI endpoints pass the config check.
 */
function configureLLM() {
  const db = getDatabase();
  db.prepare(`
    UPDATE settings SET llm_provider = ?, llm_api_key = ?, llm_model = ?
    WHERE user_id = 1
  `).run('openai', encryptSecret('sk-test-key'), 'gpt-4o-mini');
}

/**
 * Helper: clear LLM settings to test "not configured" errors.
 */
function clearLLM() {
  const db = getDatabase();
  db.prepare(`
    UPDATE settings SET llm_provider = NULL, llm_api_key = NULL, llm_model = NULL
    WHERE user_id = 1
  `).run();
}

describe('Events AI API', () => {
  let ctx: TestContext;

  beforeAll(() => {
    ctx = createTestApp();
  });

  afterAll(() => {
    ctx.cleanup();
  });

  // -----------------------------------------------------------------------
  // POST /api/events/enrich
  // -----------------------------------------------------------------------

  describe('POST /api/events/enrich', () => {
    it('returns 400 when events array is missing', async () => {
      const res = await request(ctx.app)
        .post('/api/events/enrich')
        .send({});
      expect(res.status).toBe(400);
    });

    it('returns 400 when events is empty array', async () => {
      const res = await request(ctx.app)
        .post('/api/events/enrich')
        .send({ events: [] });
      expect(res.status).toBe(400);
    });

    it('returns 400 when events is not an array', async () => {
      const res = await request(ctx.app)
        .post('/api/events/enrich')
        .send({ events: 'not-an-array' });
      expect(res.status).toBe(400);
    });

    it('returns 400 when event name is missing', async () => {
      const res = await request(ctx.app)
        .post('/api/events/enrich')
        .send({ events: [{}] });
      expect(res.status).toBe(400);
    });

    it('returns 400 when event name is empty', async () => {
      const res = await request(ctx.app)
        .post('/api/events/enrich')
        .send({ events: [{ name: '' }] });
      expect(res.status).toBe(400);
    });

    it('returns 400 when more than 20 events', async () => {
      const events = Array.from({ length: 21 }, (_, i) => ({ name: `Event ${i}` }));
      const res = await request(ctx.app)
        .post('/api/events/enrich')
        .send({ events });
      expect(res.status).toBe(400);
    });

    it('returns 400 when LLM is not configured', async () => {
      clearLLM();
      const res = await request(ctx.app)
        .post('/api/events/enrich')
        .send({ events: [{ name: 'KubeCon 2025' }] });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/not configured/i);
    });

    it('accepts valid single event payload', async () => {
      // This will fail at the actual LLM call (network), but should pass validation
      configureLLM();
      const res = await request(ctx.app)
        .post('/api/events/enrich')
        .send({ events: [{ name: 'KubeCon 2025' }] });

      // It should either succeed (if somehow LLM responds) or fail with 500
      // (network error) -- NOT a 400 validation error
      expect([200, 500]).toContain(res.status);
      if (res.status === 500) {
        expect(res.body.error).toBeDefined();
      }
    });

    it('accepts valid multi-event payload', async () => {
      configureLLM();
      const res = await request(ctx.app)
        .post('/api/events/enrich')
        .send({
          events: [
            { name: 'KubeCon 2025' },
            { name: 'AWS re:Invent' },
            { name: 'Microsoft Build' },
          ],
        });
      expect([200, 500]).toContain(res.status);
    });
  });

  // -----------------------------------------------------------------------
  // POST /api/events/bulk
  // -----------------------------------------------------------------------

  describe('POST /api/events/bulk', () => {
    it('returns 400 when events array is missing', async () => {
      const res = await request(ctx.app)
        .post('/api/events/bulk')
        .send({});
      expect(res.status).toBe(400);
    });

    it('returns 400 when events is empty array', async () => {
      const res = await request(ctx.app)
        .post('/api/events/bulk')
        .send({ events: [] });
      expect(res.status).toBe(400);
    });

    it('returns 400 when event name is missing', async () => {
      const res = await request(ctx.app)
        .post('/api/events/bulk')
        .send({ events: [{ description: 'no name' }] });
      expect(res.status).toBe(400);
    });

    it('creates a single event via bulk', async () => {
      const res = await request(ctx.app)
        .post('/api/events/bulk')
        .send({
          events: [{ name: 'BulkSingle' }],
        });
      expect(res.status).toBe(201);
      expect(res.body.events).toHaveLength(1);
      expect(res.body.events[0].name).toBe('BulkSingle');
      expect(res.body.errors).toHaveLength(0);
    });

    it('creates multiple events via bulk', async () => {
      const res = await request(ctx.app)
        .post('/api/events/bulk')
        .send({
          events: [
            { name: 'BulkA', city: 'Berlin', country: 'DE' },
            { name: 'BulkB', event_date: '2025-06-15', description: 'A test event' },
            { name: 'BulkC', location: 'Convention Center', city: 'London', country: 'UK' },
          ],
        });
      expect(res.status).toBe(201);
      expect(res.body.events).toHaveLength(3);
      expect(res.body.errors).toHaveLength(0);

      // Verify fields
      const [a, b, c] = res.body.events;
      expect(a.name).toBe('BulkA');
      expect(a.city).toBe('Berlin');
      expect(a.country).toBe('DE');

      expect(b.name).toBe('BulkB');
      expect(b.event_date).toBe('2025-06-15');
      expect(b.description).toBe('A test event');

      expect(c.name).toBe('BulkC');
      expect(c.location).toBe('Convention Center');
      expect(c.city).toBe('London');
    });

    it('created events appear in the events list', async () => {
      const res = await request(ctx.app).get('/api/events');
      expect(res.status).toBe(200);
      const names = res.body.map((e: { name: string }) => e.name);
      expect(names).toContain('BulkSingle');
      expect(names).toContain('BulkA');
      expect(names).toContain('BulkB');
      expect(names).toContain('BulkC');
    });

    it('returns 400 when more than 20 events', async () => {
      const events = Array.from({ length: 21 }, (_, i) => ({ name: `Bulk-${i}` }));
      const res = await request(ctx.app)
        .post('/api/events/bulk')
        .send({ events });
      expect(res.status).toBe(400);
    });

    it('returns 400 for invalid bulk event dates', async () => {
      const res = await request(ctx.app)
        .post('/api/events/bulk')
        .send({ events: [{ name: 'BulkBadDate', end_date: 'next-week' }] });

      expect(res.status).toBe(400);
    });

    it('creates events with all optional fields', async () => {
      const res = await request(ctx.app)
        .post('/api/events/bulk')
        .send({
          events: [{
            name: 'Full Event',
            event_date: '2025-09-10',
            end_date: '2025-09-12',
            description: 'A multi-day conference',
            location: 'Messe Berlin',
            city: 'Berlin',
            country: 'Germany',
          }],
        });
      expect(res.status).toBe(201);
      const event = res.body.events[0];
      expect(event.name).toBe('Full Event');
      expect(event.event_date).toBe('2025-09-10');
      expect(event.end_date).toBe('2025-09-12');
      expect(event.description).toBe('A multi-day conference');
      expect(event.location).toBe('Messe Berlin');
      expect(event.city).toBe('Berlin');
      expect(event.country).toBe('Germany');
    });
  });

  // -----------------------------------------------------------------------
  // POST /api/events/:id/suggest-contacts
  // -----------------------------------------------------------------------

  describe('POST /api/events/:id/suggest-contacts', () => {
    it('returns 400 for invalid event ID', async () => {
      const res = await request(ctx.app)
        .post('/api/events/abc/suggest-contacts');
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/invalid/i);
    });

    it('returns 400 when LLM is not configured', async () => {
      clearLLM();
      const result = await createEvent(ctx.app, { name: 'NoLLMEvent' });
      const res = await request(ctx.app)
        .post(`/api/events/${result.event.id}/suggest-contacts`);
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/not configured/i);
    });

    it('returns 400 for non-existent event', async () => {
      configureLLM();
      const res = await request(ctx.app)
        .post('/api/events/99999/suggest-contacts');
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/not found/i);
    });

    it('accepts request for valid event with LLM configured', async () => {
      configureLLM();
      const result = await createEvent(ctx.app, { name: 'SuggestTest Event' });
      const res = await request(ctx.app)
        .post(`/api/events/${result.event.id}/suggest-contacts`);

      // Will fail at network level, not validation
      expect([200, 500]).toContain(res.status);
    });
  });

  // -----------------------------------------------------------------------
  // Route ordering: /enrich and /bulk should not conflict with /:id
  // -----------------------------------------------------------------------

  describe('Route ordering', () => {
    it('does not treat "enrich" as an event ID', async () => {
      const res = await request(ctx.app).get('/api/events/enrich');
      // GET /api/events/enrich should be 404 (no GET handler) or 405, not a valid event response
      expect(res.status).not.toBe(200);
    });

    it('does not treat "bulk" as an event ID', async () => {
      const res = await request(ctx.app).get('/api/events/bulk');
      expect(res.status).not.toBe(200);
    });
  });
});
