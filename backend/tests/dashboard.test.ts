import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createTestApp, createContact, createTag, createEvent, createNote, type TestContext } from './helpers';
import { getDatabase } from '../src/models/database';
import { encryptSecret } from '../src/utils/secret-crypto';

function upcomingBirthday(daysAhead: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `1990-${month}-${day}`;
}

describe('Dashboard API', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = createTestApp();

    // Seed data for dashboard
    await createContact(ctx.app, {
      firstname: 'Recent',
      lastname: 'Contact',
    });

    await createContact(ctx.app, {
      firstname: 'Overdue',
      lastname: 'Friend',
      last_contact: '2024-01-01',
      contact_frequency: 7, // 7 days, way overdue
    });

    await createContact(ctx.app, {
      firstname: 'Birthday',
      lastname: 'Person',
      birthday: upcomingBirthday(7),
    });

    await createTag(ctx.app, { name: 'DashTag' });
    await createEvent(ctx.app, { name: 'DashEvent' });

    // Create a note on the first contact
    const contacts = await request(ctx.app).get('/api/contacts');
    if (contacts.body.contacts.length > 0) {
      await createNote(ctx.app, contacts.body.contacts[0].id, {
        content: 'Dashboard test note',
      });
    }
  });

  afterAll(() => {
    ctx.cleanup();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('GET /api/dashboard', () => {
    it('returns dashboard data with all sections', async () => {
      const res = await request(ctx.app).get('/api/dashboard');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('reconnectReminders');
      expect(res.body).toHaveProperty('upcomingBirthdays');
      expect(res.body).toHaveProperty('statistics');
      expect(res.body).toHaveProperty('recentContacts');
    });

    it('statistics has correct structure', async () => {
      const res = await request(ctx.app).get('/api/dashboard');
      const stats = res.body.statistics;
      expect(stats).toHaveProperty('totalContacts');
      expect(stats).toHaveProperty('totalTags');
      expect(stats).toHaveProperty('totalEvents');
      expect(stats).toHaveProperty('totalNotes');
      expect(stats).toHaveProperty('contactsAddedThisMonth');
      expect(stats).toHaveProperty('deletedContacts');
    });

    it('statistics reflect seeded data', async () => {
      const res = await request(ctx.app).get('/api/dashboard');
      const stats = res.body.statistics;
      expect(stats.totalContacts).toBe(3);
      expect(stats.totalTags).toBe(1);
      expect(stats.totalEvents).toBe(1);
      expect(stats.totalNotes).toBe(1);
    });

    it('reconnectReminders includes overdue contacts', async () => {
      const res = await request(ctx.app).get('/api/dashboard');
      expect(res.body.reconnectReminders.length).toBeGreaterThanOrEqual(1);
      const overdue = res.body.reconnectReminders.find(
        (c: any) => c.firstname === 'Overdue',
      );
      expect(overdue).toBeDefined();
      expect(overdue.overdue_days).toBeGreaterThan(0);
    });

    it('upcomingBirthdays includes contacts with birthdays', async () => {
      const res = await request(ctx.app).get('/api/dashboard');
      expect(res.body.upcomingBirthdays.length).toBeGreaterThanOrEqual(1);
    });

    it('recentContacts is an array', async () => {
      const res = await request(ctx.app).get('/api/dashboard');
      expect(Array.isArray(res.body.recentContacts)).toBe(true);
      expect(res.body.recentContacts.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('POST /api/dashboard/fun-facts', () => {
    it('parses the first JSON array from LLM output without greedy capture', async () => {
      const db = getDatabase();
      db.prepare(
        `UPDATE settings SET llm_provider = ?, llm_api_key = ?, llm_model = ? WHERE user_id = 1`
      ).run('openai', encryptSecret('sk-test-key'), 'gpt-4o-mini');

      vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
        choices: [{ message: { content: '["Fact A","Fact B"] trailing [noise]' } }],
      }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })));

      const res = await request(ctx.app)
        .post('/api/dashboard/fun-facts')
        .expect(200);

      expect(res.body.facts).toEqual(['Fact A', 'Fact B']);
    });
  });
});
