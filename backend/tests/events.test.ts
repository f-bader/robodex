import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createTestApp, createContact, type TestContext } from './helpers';

describe('Events API', () => {
  let ctx: TestContext;
  let contactId: number;

  beforeAll(async () => {
    ctx = createTestApp();
    const contact = await createContact(ctx.app, { firstname: 'EventTest' });
    contactId = contact.id;
  });

  afterAll(() => {
    ctx.cleanup();
  });

  // -----------------------------------------------------------------------
  // CRUD
  // -----------------------------------------------------------------------

  describe('GET /api/events', () => {
    it('returns empty array initially', async () => {
      const res = await request(ctx.app).get('/api/events');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(0);
    });
  });

  describe('POST /api/events', () => {
    it('creates an event with name only', async () => {
      const res = await request(ctx.app)
        .post('/api/events')
        .send({ name: 'Tech Conference' });
      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('event');
      expect(res.body.event.name).toBe('Tech Conference');
    });

    it('creates an event with all fields', async () => {
      const res = await request(ctx.app)
        .post('/api/events')
        .send({
          name: 'Annual Meetup',
          event_date: '2025-09-15',
          description: 'A big annual gathering',
          location: 'Convention Center',
          city: 'San Francisco',
          country: 'USA',
        });
      expect(res.status).toBe(201);
      expect(res.body.event.name).toBe('Annual Meetup');
      expect(res.body.event.event_date).toBe('2025-09-15');
      expect(res.body.event.city).toBe('San Francisco');
      expect(res.body.event.country).toBe('USA');
    });

    it('creates an event with end_date', async () => {
      const res = await request(ctx.app)
        .post('/api/events')
        .send({
          name: 'Multi-day Conference',
          event_date: '2025-10-01',
          end_date: '2025-10-03',
        });
      expect(res.status).toBe(201);
      expect(res.body.event.name).toBe('Multi-day Conference');
      expect(res.body.event.event_date).toBe('2025-10-01');
      expect(res.body.event.end_date).toBe('2025-10-03');
    });

    it('returns 400 when name is missing', async () => {
      const res = await request(ctx.app)
        .post('/api/events')
        .send({ description: 'No name event' });
      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });
  });

  describe('GET /api/events (after creation)', () => {
    it('returns created events', async () => {
      const res = await request(ctx.app).get('/api/events');
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(3);
    });

    it('events include contacts array', async () => {
      const res = await request(ctx.app).get('/api/events');
      const event = res.body[0];
      expect(event).toHaveProperty('contacts');
      expect(Array.isArray(event.contacts)).toBe(true);
    });

    it('multi-day event has end_date in list response', async () => {
      const res = await request(ctx.app).get('/api/events');
      const multiDay = res.body.find((e: any) => e.name === 'Multi-day Conference');
      expect(multiDay).toBeDefined();
      expect(multiDay.end_date).toBe('2025-10-03');
    });
  });

  describe('GET /api/events/:id', () => {
    it('returns a single event', async () => {
      const listRes = await request(ctx.app).get('/api/events');
      const eventId = listRes.body[0].id;

      const res = await request(ctx.app).get(`/api/events/${eventId}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('event');
      expect(res.body.event).toHaveProperty('id', eventId);
      expect(res.body.event).toHaveProperty('contacts');
    });

    it('returns 404 for non-existent event', async () => {
      const res = await request(ctx.app).get('/api/events/99999');
      expect(res.status).toBe(404);
    });
  });

  describe('PUT /api/events/:id', () => {
    it('updates event fields', async () => {
      const listRes = await request(ctx.app).get('/api/events');
      const event = listRes.body.find((e: any) => e.name === 'Tech Conference');

      const res = await request(ctx.app)
        .put(`/api/events/${event.id}`)
        .send({ name: 'Tech Conference 2025', location: 'Main Hall' });
      expect(res.status).toBe(200);
      expect(res.body.event.name).toBe('Tech Conference 2025');
      expect(res.body.event.location).toBe('Main Hall');
    });

    it('updates end_date on an event', async () => {
      const listRes = await request(ctx.app).get('/api/events');
      const multiDay = listRes.body.find((e: any) => e.name === 'Multi-day Conference');

      const res = await request(ctx.app)
        .put(`/api/events/${multiDay.id}`)
        .send({ end_date: '2025-10-05' });
      expect(res.status).toBe(200);
      expect(res.body.event.end_date).toBe('2025-10-05');
    });

    it('clears end_date by setting to null', async () => {
      const listRes = await request(ctx.app).get('/api/events');
      const multiDay = listRes.body.find((e: any) => e.name === 'Multi-day Conference');

      const res = await request(ctx.app)
        .put(`/api/events/${multiDay.id}`)
        .send({ end_date: null });
      expect(res.status).toBe(200);
      expect(res.body.event.end_date).toBeNull();
    });

    it('returns 404 for non-existent event', async () => {
      const res = await request(ctx.app)
        .put('/api/events/99999')
        .send({ name: 'Ghost' });
      expect(res.status).toBe(404);
    });
  });

  // -----------------------------------------------------------------------
  // Contact linking
  // -----------------------------------------------------------------------

  describe('POST /api/events/:id/contacts', () => {
    it('links a contact to an event with a role', async () => {
      const listRes = await request(ctx.app).get('/api/events');
      const eventId = listRes.body[0].id;

      const res = await request(ctx.app)
        .post(`/api/events/${eventId}/contacts`)
        .send({ contact_id: contactId, role: 'Speaker' });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('id');
    });

    it('event now includes the linked contact', async () => {
      const listRes = await request(ctx.app).get('/api/events');
      const eventId = listRes.body[0].id;

      const res = await request(ctx.app).get(`/api/events/${eventId}`);
      expect(res.body.event.contacts.length).toBe(1);
      expect(res.body.event.contacts[0].role).toBe('Speaker');
    });
  });

  describe('PUT /api/events/:id/contacts/:contactEventId', () => {
    it('updates the contact role', async () => {
      const listRes = await request(ctx.app).get('/api/events');
      const eventId = listRes.body[0].id;
      const eventRes = await request(ctx.app).get(`/api/events/${eventId}`);
      const contactEventId = eventRes.body.event.contacts[0].contact_event_id;

      const res = await request(ctx.app)
        .put(`/api/events/${eventId}/contacts/${contactEventId}`)
        .send({ role: 'Organizer' });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
    });

    it('returns 404 for non-existent link', async () => {
      const listRes = await request(ctx.app).get('/api/events');
      const eventId = listRes.body[0].id;

      const res = await request(ctx.app)
        .put(`/api/events/${eventId}/contacts/99999`)
        .send({ role: 'Ghost' });
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/events/:id/contacts/:contactEventId', () => {
    it('unlinks a contact from an event', async () => {
      const listRes = await request(ctx.app).get('/api/events');
      const eventId = listRes.body[0].id;
      const eventRes = await request(ctx.app).get(`/api/events/${eventId}`);
      const contactEventId = eventRes.body.event.contacts[0].contact_event_id;

      const res = await request(ctx.app)
        .delete(`/api/events/${eventId}/contacts/${contactEventId}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);

      // Verify unlinked
      const afterRes = await request(ctx.app).get(`/api/events/${eventId}`);
      expect(afterRes.body.event.contacts.length).toBe(0);
    });

    it('returns 404 for non-existent link', async () => {
      const listRes = await request(ctx.app).get('/api/events');
      const eventId = listRes.body[0].id;

      const res = await request(ctx.app)
        .delete(`/api/events/${eventId}/contacts/99999`);
      expect(res.status).toBe(404);
    });
  });

  // -----------------------------------------------------------------------
  // Delete event
  // -----------------------------------------------------------------------

  describe('DELETE /api/events/:id', () => {
    it('deletes an event', async () => {
      const listRes = await request(ctx.app).get('/api/events');
      const eventId = listRes.body[0].id;

      const res = await request(ctx.app).delete(`/api/events/${eventId}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
    });

    it('returns 404 for non-existent event', async () => {
      const res = await request(ctx.app).delete('/api/events/99999');
      expect(res.status).toBe(404);
    });
  });
});
