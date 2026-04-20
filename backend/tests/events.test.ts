import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createTestApp, createContact, type TestContext } from './helpers';
import { getDatabase } from '../src/models/database';
import { encryptSecret, decryptSecret } from '../src/utils/secret-crypto';

const stalePatResponse = {
  exists: true,
  tokenId: 'token-old',
  createdAt: '2026-04-17T08:00:34.643Z',
  expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  lastUsedAt: '2026-04-17T07:57:44.776Z',
  regeneratedAt: '2026-04-17T08:00:34.643Z',
  lifetimeHours: 24,
  scopes: ['conferences:read'],
  defaultLifetimeHours: 24,
  minLifetimeHours: 24,
  maxLifetimeHours: 2160,
  validScopes: ['conferences:read'],
};

const regeneratedPatResponse = {
  ...stalePatResponse,
  token: 'ctpat_rotated_765085f2631bb68b_a000a63a61403b9ea3e3cf4102ceefe017538babe2658a568bd1152778d1895b',
  tokenId: 'token-new',
  expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  regeneratedAt: '2026-04-17T09:00:34.643Z',
  lifetimeHours: 48,
};

const conferenceResponse = {
  '@odata.count': 2,
  value: [
    {
      id: 'conf-black-ice-summit-2026',
      name: 'Black Ice Summit 2026',
      location: 'Las Vegas',
      country: 'USA',
      startDate: '2026-08-01',
      endDate: '2026-08-06',
      description: 'Security conference',
    },
    {
      id: 'conf-shellcon-east-2026',
      name: 'ShellCon East 2026',
      location: 'Washington',
      country: 'USA',
      startDate: '2026-01-16',
      endDate: '2026-01-18',
      description: 'Community conference',
    },
  ],
};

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

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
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

    it('accepts an empty optional end_date and stores null', async () => {
      const res = await request(ctx.app)
        .post('/api/events')
        .send({
          name: 'Nullable End Date',
          event_date: '2025-12-01',
          end_date: '',
        });

      expect(res.status).toBe(201);
      expect(res.body.event.end_date).toBeNull();
    });

    it('returns 400 when name is missing', async () => {
      const res = await request(ctx.app)
        .post('/api/events')
        .send({ description: 'No name event' });
      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 409 for duplicate names with same start date after normalization', async () => {
      await request(ctx.app)
        .post('/api/events')
        .send({ name: 'Sentinel Summit 2026', event_date: '2026-06-22' })
        .expect(201);

      const res = await request(ctx.app)
        .post('/api/events')
        .send({ name: 'S E N T I N E L   S U M M I T - 2026', event_date: '2026-06-22' });

      expect(res.status).toBe(409);
      expect(res.body.error).toContain('same name and start date');
    });

    it('returns 400 for invalid event dates', async () => {
      const res = await request(ctx.app)
        .post('/api/events')
        .send({ name: 'Invalid Date Event', event_date: 'not-a-date' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBeDefined();
    });
  });

  describe('GET /api/events (after creation)', () => {
    it('returns created events', async () => {
      const res = await request(ctx.app).get('/api/events');
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(5);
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

    it('returns 409 when update would create a normalized duplicate on same start date', async () => {
      const first = await request(ctx.app)
        .post('/api/events')
        .send({ name: 'SignalRidge IL', event_date: '2026-06-23' })
        .expect(201);

      const second = await request(ctx.app)
        .post('/api/events')
        .send({ name: 'Different Event', event_date: '2026-06-23' })
        .expect(201);

      const res = await request(ctx.app)
        .put(`/api/events/${second.body.event.id}`)
        .send({ name: 'Signal Ridge - IL' });

      expect(first.body.event.id).not.toBe(second.body.event.id);
      expect(res.status).toBe(409);
      expect(res.body.error).toContain('same name and start date');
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

  describe('POST /api/events/:id/copy', () => {
    it('copies an event without dates and only keeps organizers', async () => {
      const organizer = await createContact(ctx.app, {
        firstname: 'Olivia',
        lastname: 'Organizer',
        email: 'olivia.organizer@example.com',
      });
      const speaker = await createContact(ctx.app, {
        firstname: 'Sam',
        lastname: 'Speaker',
        email: 'sam.speaker@example.com',
      });
      const attendee = await createContact(ctx.app, {
        firstname: 'Alex',
        lastname: 'Attendee',
        email: 'alex.attendee@example.com',
      });

      const createRes = await request(ctx.app)
        .post('/api/events')
        .send({
          name: 'Original Event',
          event_date: '2026-09-15',
          end_date: '2026-09-16',
          description: 'Original description',
          location: 'Grand Hall',
          city: 'Berlin',
          country: 'Germany',
        })
        .expect(201);

      const sourceEventId = createRes.body.event.id;

      await request(ctx.app)
        .post(`/api/events/${sourceEventId}/contacts`)
        .send({ contact_id: organizer.id, role: 'organizer' })
        .expect(200);

      await request(ctx.app)
        .post(`/api/events/${sourceEventId}/contacts`)
        .send({ contact_id: speaker.id, role: 'speaker' })
        .expect(200);

      await request(ctx.app)
        .post(`/api/events/${sourceEventId}/contacts`)
        .send({ contact_id: attendee.id, role: 'attendee' })
        .expect(200);

      const res = await request(ctx.app)
        .post(`/api/events/${sourceEventId}/copy`)
        .expect(201);

      expect(res.body.event.id).not.toBe(sourceEventId);
      expect(res.body.event.name).toBe('Original Event (Copy)');
      expect(res.body.event.description).toBe('Original description');
      expect(res.body.event.location).toBe('Grand Hall');
      expect(res.body.event.city).toBe('Berlin');
      expect(res.body.event.country).toBe('Germany');
      expect(res.body.event.event_date).toBeNull();
      expect(res.body.event.end_date).toBeNull();
      expect(res.body.event.contacts).toHaveLength(1);
      expect(res.body.event.contacts[0].firstname).toBe('Olivia');
      expect(res.body.event.contacts[0].role).toBe('organizer');
    });

    it('returns 404 when copying a non-existent event', async () => {
      const res = await request(ctx.app).post('/api/events/99999/copy');
      expect(res.status).toBe(404);
    });
  });

  describe('WhereMyMVPs conference integration', () => {
    beforeAll(() => {
      const db = getDatabase();
      db.prepare(
        `UPDATE settings
         SET wmm_token_encrypted = ?, wmm_token_token_id = ?, wmm_token_expires_at = ?, wmm_token_regenerated_at = ?
         WHERE user_id = 1`
      ).run(
        encryptSecret('ctpat_seed_765085f2631bb68b_a000a63a61403b9ea3e3cf4102ceefe017538babe2658a568bd1152778d1895a'),
        'token-old',
        stalePatResponse.expiresAt,
        stalePatResponse.regeneratedAt,
      );
    });

    it('searches conferences and rotates the token to 48 hours', async () => {
      const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = input.toString();
        if (url.endsWith('/pat')) {
          return new Response(JSON.stringify(stalePatResponse), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (url.endsWith('/pat/regenerate')) {
          expect(init?.method).toBe('POST');
          return new Response(JSON.stringify(regeneratedPatResponse), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (url.includes('/conferences?')) {
          return new Response(JSON.stringify(conferenceResponse), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        throw new Error(`Unexpected fetch URL: ${url}`);
      });
      vi.stubGlobal('fetch', fetchMock);

      const res = await request(ctx.app).get('/api/events/external/search').query({ q: 'black' });
      expect(res.status).toBe(200);
      expect(res.body.conferences).toHaveLength(2);
      expect(res.body.conferences[0].name).toBe('Black Ice Summit 2026');

      const db = getDatabase();
      const row = db.prepare('SELECT wmm_token_encrypted, wmm_token_token_id FROM settings WHERE user_id = 1').get() as { wmm_token_encrypted: string; wmm_token_token_id: string };
      expect(decryptSecret(row.wmm_token_encrypted)).toBe(regeneratedPatResponse.token);
      expect(row.wmm_token_token_id).toBe('token-new');
    });

    it('imports conferences and skips exact duplicates by name and start date', async () => {
      await request(ctx.app)
        .post('/api/events')
        .send({ name: 'Black Ice Summit 2026', event_date: '2026-08-01' })
        .expect(201);

      const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
        const url = input.toString();
        if (url.endsWith('/pat')) {
          return new Response(JSON.stringify(regeneratedPatResponse), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (url.endsWith('/conferences')) {
          return new Response(JSON.stringify(conferenceResponse), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        throw new Error(`Unexpected fetch URL: ${url}`);
      });
      vi.stubGlobal('fetch', fetchMock);

      const res = await request(ctx.app).post('/api/events/import-wheremymvps');
      expect(res.status).toBe(201);
      expect(res.body.imported).toBe(1);
      expect(res.body.skipped).toBe(1);

      const eventsRes = await request(ctx.app).get('/api/events');
      const imported = eventsRes.body.find((event: { name: string }) => event.name === 'ShellCon East 2026');
      expect(imported).toBeDefined();
      expect(imported.city).toBe('Washington');
      expect(imported.country).toBe('USA');
    });

    it('previews only importable conferences and reports skipped duplicates', async () => {
      await request(ctx.app)
        .post('/api/events')
        .send({ name: 'Sideband Leeds 2026', event_date: '2026-06-13' })
        .expect(201);

      const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
        const url = input.toString();
        if (url.endsWith('/pat')) {
          return new Response(JSON.stringify(regeneratedPatResponse), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (url.endsWith('/conferences')) {
          return new Response(JSON.stringify({
            '@odata.count': 2,
            value: [
              {
                id: 'conf-sideband-leeds-2026',
                name: 'Sideband Leeds 2026',
                location: 'Leeds',
                country: 'UK',
                startDate: '2026-06-13',
                endDate: '2026-06-13',
                description: 'Regional security conference',
              },
              {
                id: 'conf-sideband-vancouver-2026',
                name: 'Sideband Vancouver 2026',
                location: 'Vancouver',
                country: 'Canada',
                startDate: '2026-05-31',
                endDate: '2026-06-01',
                description: 'Community security conference',
              },
            ],
          }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        throw new Error(`Unexpected fetch URL: ${url}`);
      });
      vi.stubGlobal('fetch', fetchMock);

      const res = await request(ctx.app).get('/api/events/import-wheremymvps/preview');
      expect(res.status).toBe(200);
      expect(res.body.total).toBe(2);
      expect(res.body.skipped).toBe(1);
      expect(res.body.importable).toHaveLength(1);
      expect(res.body.importable[0].name).toBe('Sideband Vancouver 2026');
    });

    it('imports only the selected conference IDs', async () => {
      const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
        const url = input.toString();
        if (url.endsWith('/pat')) {
          return new Response(JSON.stringify(regeneratedPatResponse), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (url.endsWith('/conferences')) {
          return new Response(JSON.stringify({
            '@odata.count': 3,
            value: [
              ...conferenceResponse.value,
              {
                id: 'conf-securesphere-houston-2026',
                name: 'SecureSphere Houston 2026',
                location: 'Houston',
                country: 'USA',
                startDate: '2026-04-30',
                endDate: '2026-04-30',
                description: 'Regional security conference',
              },
            ],
          }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        throw new Error(`Unexpected fetch URL: ${url}`);
      });
      vi.stubGlobal('fetch', fetchMock);

      const res = await request(ctx.app)
        .post('/api/events/import-wheremymvps')
        .send({ conferenceIds: ['conf-securesphere-houston-2026'] });

      expect(res.status).toBe(201);
      expect(res.body.total).toBe(1);
      expect(res.body.imported).toBe(1);
      expect(res.body.skipped).toBe(0);
      expect(res.body.events).toHaveLength(1);
      expect(res.body.events[0].name).toBe('SecureSphere Houston 2026');

      const eventsRes = await request(ctx.app).get('/api/events');
      expect(eventsRes.body.some((event: { name: string }) => event.name === 'SecureSphere Houston 2026')).toBe(true);
      expect(res.body.events.some((event: { name: string }) => event.name === 'ShellCon East 2026')).toBe(false);
    });

    it('skips duplicates case-insensitively and ignores whitespace and special chars', async () => {
      await request(ctx.app)
        .post('/api/events')
        .send({ name: 'F R O N T I E R   H A C K C A M P  2026', event_date: '2026-10-07' })
        .expect(201);

      const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
        const url = input.toString();
        if (url.includes('/pat')) {
          return new Response(JSON.stringify(regeneratedPatResponse), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }
        if (url.endsWith('/conferences')) {
          return new Response(JSON.stringify({
            '@odata.count': 1,
            value: [
              {
                id: 'conf-frontier-hackcamp-2026',
                name: 'Frontier Hackcamp 2026',
                location: 'Deadwood',
                country: 'USA',
                startDate: '2026-10-07',
                endDate: '2026-10-09',
                description: 'Security event',
              },
            ],
          }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        throw new Error(`Unexpected fetch URL: ${url}`);
      });
      vi.stubGlobal('fetch', fetchMock);

      const res = await request(ctx.app).post('/api/events/import-wheremymvps');
      expect(res.status).toBe(201);
      expect(res.body.imported).toBe(0);
      expect(res.body.skipped).toBe(1);

      const eventsRes = await request(ctx.app).get('/api/events');
      const sameDateEvents = eventsRes.body.filter((event: { event_date: string }) => (
        event.event_date === '2026-10-07'
      ));
      expect(sameDateEvents).toHaveLength(1);
      expect(eventsRes.body.some((event: { name: string }) => event.name === 'Frontier Hackcamp 2026')).toBe(false);
    });
  });
});
