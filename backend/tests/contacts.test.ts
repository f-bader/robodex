import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createTestApp, createTag, createAttribute, createEvent, type TestContext } from './helpers';

describe('Contacts API', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = createTestApp();
    await request(ctx.app).get('/api/auth/me');
  });

  afterAll(() => {
    ctx.cleanup();
  });

  describe('GET /api/contacts', () => {
    it('returns empty list initially', async () => {
      const res = await request(ctx.app).get('/api/contacts');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('contacts');
      expect(res.body).toHaveProperty('total', 0);
      expect(Array.isArray(res.body.contacts)).toBe(true);
    });
  });

  describe('POST /api/contacts', () => {
    it('creates a contact with minimal fields (firstname only)', async () => {
      const res = await request(ctx.app)
        .post('/api/contacts')
        .send({ firstname: 'Alice' });
      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('contact');
      expect(res.body.contact).toHaveProperty('id');
      expect(res.body.contact.firstname).toBe('Alice');
      expect(res.body.contact).toHaveProperty('tags');
      expect(res.body.contact).toHaveProperty('attributes');
      expect(res.body.contact).toHaveProperty('notes_count', 0);
    });

    it('creates a contact with all fields', async () => {
      const res = await request(ctx.app)
        .post('/api/contacts')
        .send({
          firstname: 'Bob',
          lastname: 'Smith',
          title: 'CEO',
          company: 'Acme Corp',
          email: 'bob@acme.com',
          twitter: '@bob',
          linkedin: 'bobsmith',
          bsky: 'bob.bsky.social',
          mastodon: '@bob@mastodon.social',
          microsoft_mvp_profile: '2881ad4f-04c6-ec11-a7b5-0022482d3c49',
          last_contact: '2025-01-15',
          contact_frequency: 30,
          birthday: '1990-06-15',
        });
      expect(res.status).toBe(201);
      expect(res.body.contact.firstname).toBe('Bob');
      expect(res.body.contact.lastname).toBe('Smith');
      expect(res.body.contact.title).toBe('CEO');
      expect(res.body.contact.company).toBe('Acme Corp');
      expect(res.body.contact.email).toBe('bob@acme.com');
      expect(res.body.contact.twitter).toBe('@bob');
      expect(res.body.contact.microsoft_mvp_profile).toBe('2881ad4f-04c6-ec11-a7b5-0022482d3c49');
      expect(res.body.contact.contact_frequency).toBe(30);
      expect(res.body.contact.birthday).toBe('1990-06-15');
    });

    it('accepts an empty optional birthday and stores null', async () => {
      const res = await request(ctx.app)
        .post('/api/contacts')
        .send({ firstname: 'NoBirthday', birthday: '' });

      expect(res.status).toBe(201);
      expect(res.body.contact.birthday).toBeNull();
    });

    it('creates a contact with tag_ids and attribute_ids', async () => {
      const tag = await createTag(ctx.app, { name: 'VIP' });
      const attr = await createAttribute(ctx.app, { name: 'Speaker' });

      const res = await request(ctx.app)
        .post('/api/contacts')
        .send({
          firstname: 'Charlie',
          tag_ids: [tag.id],
          attribute_ids: [attr.id],
        });
      expect(res.status).toBe(201);
      expect(res.body.contact.firstname).toBe('Charlie');
      expect(res.body.contact.tags.length).toBe(1);
      expect(res.body.contact.tags[0].name).toBe('VIP');
      expect(res.body.contact.attributes.length).toBe(1);
      expect(res.body.contact.attributes[0].name).toBe('Speaker');
    });

    it('returns 400 when firstname is missing', async () => {
      const res = await request(ctx.app)
        .post('/api/contacts')
        .send({ lastname: 'NoFirst' });
      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 400 for invalid date fields', async () => {
      const res = await request(ctx.app)
        .post('/api/contacts')
        .send({ firstname: 'BrokenDate', birthday: 'not-a-date' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBeDefined();
    });

    it('rolls back contact creation when relation insert fails', async () => {
      const before = await request(ctx.app).get('/api/contacts');

      const res = await request(ctx.app)
        .post('/api/contacts')
        .send({ firstname: 'RollbackCreate', tag_ids: [99999] });

      expect(res.status).toBe(500);

      const after = await request(ctx.app).get('/api/contacts');
      expect(after.body.total).toBe(before.body.total);
      expect(after.body.contacts.some((contact: any) => contact.firstname === 'RollbackCreate')).toBe(false);
    });
  });

  describe('GET /api/contacts (after creation)', () => {
    it('returns all contacts with total count', async () => {
      const res = await request(ctx.app).get('/api/contacts');
      expect(res.status).toBe(200);
      expect(res.body.total).toBe(4); // Alice, Bob, NoBirthday, Charlie
      expect(res.body.contacts.length).toBe(4);
    });

    it('each contact has enriched fields', async () => {
      const res = await request(ctx.app).get('/api/contacts');
      const contact = res.body.contacts[0];
      expect(contact).toHaveProperty('id');
      expect(contact).toHaveProperty('firstname');
      expect(contact).toHaveProperty('tags');
      expect(contact).toHaveProperty('attributes');
      expect(contact).toHaveProperty('notes_count');
    });
  });

  describe('GET /api/contacts/:id', () => {
    it('returns a single contact with relations', async () => {
      const listRes = await request(ctx.app).get('/api/contacts');
      const contactId = listRes.body.contacts[0].id;

      const res = await request(ctx.app).get(`/api/contacts/${contactId}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('id', contactId);
      expect(res.body).toHaveProperty('tags');
      expect(res.body).toHaveProperty('attributes');
      expect(res.body).toHaveProperty('notes_count');
    });

    it('returns 404 for non-existent contact', async () => {
      const res = await request(ctx.app).get('/api/contacts/99999');
      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
    });
  });

  describe('PUT /api/contacts/:id', () => {
    it('updates contact fields', async () => {
      const listRes = await request(ctx.app).get('/api/contacts');
      const alice = listRes.body.contacts.find((c: any) => c.firstname === 'Alice');

      const res = await request(ctx.app)
        .put(`/api/contacts/${alice.id}`)
        .send({
          lastname: 'Anderson',
          title: 'CTO',
          company: 'Tech Co',
          microsoft_mvp_profile: 'https://mvp.microsoft.com/en-US/MVP/profile/2881ad4f-04c6-ec11-a7b5-0022482d3c49',
        });
      expect(res.status).toBe(200);
      expect(res.body.firstname).toBe('Alice');
      expect(res.body.lastname).toBe('Anderson');
      expect(res.body.title).toBe('CTO');
      expect(res.body.company).toBe('Tech Co');
      expect(res.body.microsoft_mvp_profile).toBe('https://mvp.microsoft.com/en-US/MVP/profile/2881ad4f-04c6-ec11-a7b5-0022482d3c49');
    });

    it('updates tag_ids (replaces existing)', async () => {
      const listRes = await request(ctx.app).get('/api/contacts');
      const charlie = listRes.body.contacts.find((c: any) => c.firstname === 'Charlie');
      const newTag = await createTag(ctx.app, { name: 'Colleague' });

      const res = await request(ctx.app)
        .put(`/api/contacts/${charlie.id}`)
        .send({ tag_ids: [newTag.id] });
      expect(res.status).toBe(200);
      expect(res.body.tags.length).toBe(1);
      expect(res.body.tags[0].name).toBe('Colleague');
    });

    it('returns 404 for non-existent contact', async () => {
      const res = await request(ctx.app)
        .put('/api/contacts/99999')
        .send({ firstname: 'Ghost' });
      expect(res.status).toBe(404);
    });

    it('accepts clearing birthday with an empty string', async () => {
      const listRes = await request(ctx.app).get('/api/contacts');
      const bob = listRes.body.contacts.find((c: any) => c.firstname === 'Bob');

      const res = await request(ctx.app)
        .put(`/api/contacts/${bob.id}`)
        .send({ birthday: '' });

      expect(res.status).toBe(200);

      const after = await request(ctx.app).get(`/api/contacts/${bob.id}`);
      expect(after.body.birthday).toBeNull();
    });

    it('accepts clearing contact_frequency with null', async () => {
      const listRes = await request(ctx.app).get('/api/contacts');
      const bob = listRes.body.contacts.find((c: any) => c.firstname === 'Bob');

      const res = await request(ctx.app)
        .put(`/api/contacts/${bob.id}`)
        .send({ contact_frequency: null });

      expect(res.status).toBe(200);
      expect(res.body.contact_frequency).toBeNull();

      const after = await request(ctx.app).get(`/api/contacts/${bob.id}`);
      expect(after.body.contact_frequency).toBeNull();
    });

    it('rolls back relation replacement when tag update fails', async () => {
      const listRes = await request(ctx.app).get('/api/contacts');
      const charlie = listRes.body.contacts.find((c: any) => c.firstname === 'Charlie');
      const previousTagNames = charlie.tags.map((tag: { name: string }) => tag.name);

      const res = await request(ctx.app)
        .put(`/api/contacts/${charlie.id}`)
        .send({ tag_ids: [99999] });
      expect(res.status).toBe(500);

      const after = await request(ctx.app).get(`/api/contacts/${charlie.id}`);
      expect(after.body.tags.map((tag: { name: string }) => tag.name)).toEqual(previousTagNames);
    });
  });

  describe('GET /api/contacts/search', () => {
    it('searches by query text', async () => {
      const res = await request(ctx.app)
        .get('/api/contacts/search')
        .query({ q: 'Alice' });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('results');
      expect(res.body).toHaveProperty('total');
      expect(res.body.results.length).toBeGreaterThanOrEqual(1);
      expect(res.body.results[0].firstname).toBe('Alice');
    });

    it('searches by tag IDs', async () => {
      const tagsRes = await request(ctx.app).get('/api/tags');
      const vipTag = tagsRes.body.find((t: any) => t.name === 'VIP');

      // VIP tag was replaced on Charlie, so search for Colleague instead
      const colleagueTag = tagsRes.body.find((t: any) => t.name === 'Colleague');
      if (colleagueTag) {
        const res = await request(ctx.app)
          .get('/api/contacts/search')
          .query({ tags: String(colleagueTag.id) });
        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty('results');
      }
    });

    it('returns 400 for invalid tag filters', async () => {
      const res = await request(ctx.app)
        .get('/api/contacts/search')
        .query({ tags: '1,abc' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBeDefined();
    });

    it('returns empty results for non-matching query', async () => {
      const res = await request(ctx.app)
        .get('/api/contacts/search')
        .query({ q: 'ZZZNonExistent' });
      expect(res.status).toBe(200);
      expect(res.body.total).toBe(0);
      expect(res.body.results.length).toBe(0);
    });

    it('searches by tag name', async () => {
      // Charlie has the "Colleague" tag from earlier test
      const res = await request(ctx.app)
        .get('/api/contacts/search')
        .query({ q: 'Colleague' });
      expect(res.status).toBe(200);
      expect(res.body.results.length).toBeGreaterThanOrEqual(1);
      expect(res.body.results.some((c: any) => c.firstname === 'Charlie')).toBe(true);
    });

    it('searches by attribute name', async () => {
      // Charlie has the "Speaker" attribute from creation
      const res = await request(ctx.app)
        .get('/api/contacts/search')
        .query({ q: 'Speaker' });
      expect(res.status).toBe(200);
      expect(res.body.results.length).toBeGreaterThanOrEqual(1);
      expect(res.body.results.some((c: any) => c.firstname === 'Charlie')).toBe(true);
    });

    it('searches by note content', async () => {
      // First add a note to Alice
      const listRes = await request(ctx.app).get('/api/contacts');
      const alice = listRes.body.contacts.find((c: any) => c.firstname === 'Alice');

      await request(ctx.app)
        .post(`/api/contacts/${alice.id}/notes`)
        .send({ content: 'Met at the annual blockchain conference', note_date: '2025-03-01' });

      const res = await request(ctx.app)
        .get('/api/contacts/search')
        .query({ q: 'blockchain conference' });
      expect(res.status).toBe(200);
      expect(res.body.results.length).toBeGreaterThanOrEqual(1);
      expect(res.body.results.some((c: any) => c.firstname === 'Alice')).toBe(true);
    });

    it('searches by title', async () => {
      const res = await request(ctx.app)
        .get('/api/contacts/search')
        .query({ q: 'CEO' });
      expect(res.status).toBe(200);
      expect(res.body.results.length).toBeGreaterThanOrEqual(1);
      expect(res.body.results.some((c: any) => c.firstname === 'Bob')).toBe(true);
    });
  });

  describe('GET /api/contacts/companies', () => {
    it('returns distinct company names', async () => {
      const res = await request(ctx.app).get('/api/contacts/companies');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body).toContain('Acme Corp');
    });

    it('does not include empty or null companies', async () => {
      // Alice has no company by default
      const res = await request(ctx.app).get('/api/contacts/companies');
      expect(res.status).toBe(200);
      expect(res.body).not.toContain('');
      expect(res.body).not.toContain(null);
    });
  });

  describe('DELETE /api/contacts/:id', () => {
    it('soft deletes a contact', async () => {
      const listRes = await request(ctx.app).get('/api/contacts');
      const alice = listRes.body.contacts.find((c: any) => c.firstname === 'Alice');

      const res = await request(ctx.app).delete(`/api/contacts/${alice.id}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);

      // Contact should no longer appear in list
      const afterRes = await request(ctx.app).get('/api/contacts');
      expect(afterRes.body.contacts.find((c: any) => c.firstname === 'Alice')).toBeUndefined();
    });

    it('returns 404 for non-existent contact', async () => {
      const res = await request(ctx.app).delete('/api/contacts/99999');
      expect(res.status).toBe(404);
    });
  });

  // -----------------------------------------------------------------------
  // Auto-link to events
  // -----------------------------------------------------------------------

  describe('POST /api/contacts (auto-link to events)', () => {
    it('auto-links new contact to a single-day event matching today', async () => {
      const today = new Date().toISOString().split('T')[0];
      await createEvent(ctx.app, { name: 'Today Event', event_date: today });

      const res = await request(ctx.app)
        .post('/api/contacts')
        .send({ firstname: 'AutoLink1' });
      expect(res.status).toBe(201);
      expect(res.body.auto_linked_events).toContain('Today Event');
    });

    it('auto-links new contact to a date-range event spanning today', async () => {
      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
      const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
      await createEvent(ctx.app, { name: 'Range Event', event_date: yesterday, end_date: tomorrow });

      const res = await request(ctx.app)
        .post('/api/contacts')
        .send({ firstname: 'AutoLink2' });
      expect(res.status).toBe(201);
      expect(res.body.auto_linked_events).toContain('Range Event');
    });

    it('does not auto-link to events not matching today', async () => {
      // Create a fresh test app to avoid leftover events
      const ctx2 = createTestApp();
      const pastDate = '2020-01-01';
      await createEvent(ctx2.app, { name: 'Past Event', event_date: pastDate });

      const res = await request(ctx2.app)
        .post('/api/contacts')
        .send({ firstname: 'NoLink' });
      expect(res.status).toBe(201);
      expect(res.body.auto_linked_events).toBeUndefined();
      ctx2.cleanup();
    });

    it('does not auto-link when auto_link_events setting is disabled', async () => {
      const ctx2 = createTestApp();
      const today = new Date().toISOString().split('T')[0];
      await createEvent(ctx2.app, { name: 'Today Disabled', event_date: today });

      // Disable auto_link_events
      await request(ctx2.app)
        .put('/api/settings')
        .send({ auto_link_events: 0 });

      const res = await request(ctx2.app)
        .post('/api/contacts')
        .send({ firstname: 'NoAutoLink' });
      expect(res.status).toBe(201);
      expect(res.body.auto_linked_events).toBeUndefined();
      ctx2.cleanup();
    });
  });
});
