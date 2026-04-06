import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createTestApp, type TestContext } from '../helpers';

describe('Integration Workflows', () => {
  let ctx: TestContext;

  beforeAll(() => {
    ctx = createTestApp();
  });

  afterAll(() => {
    ctx.cleanup();
  });

  // -----------------------------------------------------------------------
  // Workflow 1: Full contact lifecycle
  // Create contact -> add tags/attributes -> add notes -> link to event
  // -> soft delete -> restore -> verify intact -> permanent delete
  // -----------------------------------------------------------------------

  describe('Full contact lifecycle', () => {
    let contactId: number;
    let tagId: number;
    let attrId: number;
    let eventId: number;
    let noteId: number;

    it('creates supporting data (tag, attribute, event)', async () => {
      const tagRes = await request(ctx.app)
        .post('/api/tags')
        .send({ name: 'Integration', color: '#123456' });
      expect(tagRes.status).toBe(201);
      tagId = tagRes.body.id;

      const attrRes = await request(ctx.app)
        .post('/api/attributes')
        .send({ name: 'Tester' });
      expect(attrRes.status).toBe(201);
      attrId = attrRes.body.id;

      const eventRes = await request(ctx.app)
        .post('/api/events')
        .send({ name: 'Test Event', event_date: '2025-12-01' });
      expect(eventRes.status).toBe(201);
      eventId = eventRes.body.event.id;
    });

    it('creates a contact with tags and attributes', async () => {
      const res = await request(ctx.app)
        .post('/api/contacts')
        .send({
          firstname: 'Integration',
          lastname: 'User',
          email: 'integration@test.com',
          tag_ids: [tagId],
          attribute_ids: [attrId],
        });
      expect(res.status).toBe(201);
      contactId = res.body.contact.id;
      expect(res.body.contact.tags.length).toBe(1);
      expect(res.body.contact.attributes.length).toBe(1);
    });

    it('adds a note to the contact', async () => {
      const res = await request(ctx.app)
        .post(`/api/contacts/${contactId}/notes`)
        .send({ content: 'Integration test note', note_date: '2025-03-30' });
      expect(res.status).toBe(201);
      noteId = res.body.id;
    });

    it('links contact to event', async () => {
      const res = await request(ctx.app)
        .post(`/api/events/${eventId}/contacts`)
        .send({ contact_id: contactId, role: 'Participant' });
      expect(res.status).toBe(200);
    });

    it('verifies full contact state', async () => {
      const res = await request(ctx.app).get(`/api/contacts/${contactId}`);
      expect(res.status).toBe(200);
      expect(res.body.firstname).toBe('Integration');
      expect(res.body.tags.length).toBe(1);
      expect(res.body.attributes.length).toBe(1);
      expect(res.body.notes_count).toBe(1);
    });

    it('soft deletes the contact', async () => {
      const res = await request(ctx.app).delete(`/api/contacts/${contactId}`);
      expect(res.status).toBe(200);
    });

    it('contact appears in recycle bin', async () => {
      const res = await request(ctx.app).get('/api/recycle-bin');
      const found = res.body.find((c: any) => c.id === contactId);
      expect(found).toBeDefined();
    });

    it('contact is not in main contacts list', async () => {
      const res = await request(ctx.app).get('/api/contacts');
      const found = res.body.contacts.find((c: any) => c.id === contactId);
      expect(found).toBeUndefined();
    });

    it('restores the contact', async () => {
      const res = await request(ctx.app)
        .post(`/api/recycle-bin/${contactId}/restore`);
      expect(res.status).toBe(200);
    });

    it('restored contact retains all relationships', async () => {
      const res = await request(ctx.app).get(`/api/contacts/${contactId}`);
      expect(res.status).toBe(200);
      expect(res.body.firstname).toBe('Integration');
      expect(res.body.tags.length).toBe(1);
      expect(res.body.attributes.length).toBe(1);
      expect(res.body.notes_count).toBe(1);
    });

    it('permanently deletes the contact', async () => {
      // Soft delete first
      await request(ctx.app).delete(`/api/contacts/${contactId}`);
      // Then permanent delete
      const res = await request(ctx.app).delete(`/api/recycle-bin/${contactId}`);
      expect(res.status).toBe(200);

      // Verify gone everywhere
      const contactRes = await request(ctx.app).get(`/api/contacts/${contactId}`);
      expect(contactRes.status).toBe(404);
      const binRes = await request(ctx.app).get('/api/recycle-bin');
      expect(binRes.body.find((c: any) => c.id === contactId)).toBeUndefined();
    });
  });

  // -----------------------------------------------------------------------
  // Workflow 2: Search with filters
  // -----------------------------------------------------------------------

  describe('Search with multiple filters', () => {
    let tag1Id: number;
    let tag2Id: number;
    let attr1Id: number;

    it('creates tags and attributes for filtering', async () => {
      const t1 = await request(ctx.app)
        .post('/api/tags')
        .send({ name: 'SearchTag1' });
      tag1Id = t1.body.id;

      const t2 = await request(ctx.app)
        .post('/api/tags')
        .send({ name: 'SearchTag2' });
      tag2Id = t2.body.id;

      const a1 = await request(ctx.app)
        .post('/api/attributes')
        .send({ name: 'SearchAttr1' });
      attr1Id = a1.body.id;
    });

    it('creates contacts with different tags', async () => {
      await request(ctx.app)
        .post('/api/contacts')
        .send({ firstname: 'Alice', lastname: 'Search', tag_ids: [tag1Id] });

      await request(ctx.app)
        .post('/api/contacts')
        .send({ firstname: 'Bob', lastname: 'Search', tag_ids: [tag2Id], attribute_ids: [attr1Id] });

      await request(ctx.app)
        .post('/api/contacts')
        .send({ firstname: 'Charlie', lastname: 'Other' });
    });

    it('searches by text returns matching contacts', async () => {
      const res = await request(ctx.app)
        .get('/api/contacts/search')
        .query({ q: 'Search' });
      expect(res.body.total).toBe(2); // Alice Search, Bob Search
    });

    it('searches by tag filters correctly', async () => {
      const res = await request(ctx.app)
        .get('/api/contacts/search')
        .query({ tags: String(tag1Id) });
      expect(res.body.total).toBe(1);
      expect(res.body.results[0].firstname).toBe('Alice');
    });

    it('searches by attribute filters correctly', async () => {
      const res = await request(ctx.app)
        .get('/api/contacts/search')
        .query({ attributes: String(attr1Id) });
      expect(res.body.total).toBe(1);
      expect(res.body.results[0].firstname).toBe('Bob');
    });

    it('combined text + tag search', async () => {
      const res = await request(ctx.app)
        .get('/api/contacts/search')
        .query({ q: 'Search', tags: String(tag2Id) });
      expect(res.body.total).toBe(1);
      expect(res.body.results[0].firstname).toBe('Bob');
    });
  });

  // -----------------------------------------------------------------------
  // Workflow 3: Dashboard reflects real data
  // -----------------------------------------------------------------------

  describe('Dashboard reflects seeded data', () => {
    it('creates contacts with overdue reconnection', async () => {
      await request(ctx.app)
        .post('/api/contacts')
        .send({
          firstname: 'Overdue',
          lastname: 'Dashboard',
          last_contact: '2024-01-01',
          contact_frequency: 14,
        });
    });

    it('dashboard statistics match', async () => {
      const contactsRes = await request(ctx.app).get('/api/contacts');
      const tagsRes = await request(ctx.app).get('/api/tags');
      const eventsRes = await request(ctx.app).get('/api/events');

      const dashRes = await request(ctx.app).get('/api/dashboard');
      expect(dashRes.body.statistics.totalContacts).toBe(contactsRes.body.total);
      expect(dashRes.body.statistics.totalTags).toBe(tagsRes.body.length);
      expect(dashRes.body.statistics.totalEvents).toBe(eventsRes.body.length);
    });

    it('reconnect reminders include overdue contact', async () => {
      const dashRes = await request(ctx.app).get('/api/dashboard');
      const overdue = dashRes.body.reconnectReminders.find(
        (c: any) => c.firstname === 'Overdue' && c.lastname === 'Dashboard',
      );
      expect(overdue).toBeDefined();
    });
  });

  // -----------------------------------------------------------------------
  // Workflow 4: Settings round-trip
  // -----------------------------------------------------------------------

  describe('Settings round-trip', () => {
    it('updates and reads back settings', async () => {
      // Ensure user exists (AUTH_BYPASS)
      await request(ctx.app).get('/api/auth/me');

      await request(ctx.app)
        .put('/api/settings')
        .send({
          timezone: 'Europe/Berlin',
          dailyReminderTime: '10:00',
          emailEnabled: false,
        });

      const res = await request(ctx.app).get('/api/settings');
      expect(res.body.settings.timezone).toBe('Europe/Berlin');
      expect(res.body.settings.daily_reminder_time).toBe('10:00');
      expect(res.body.settings.email_notifications_enabled).toBe(0);
    });
  });
});
