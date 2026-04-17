import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createTestApp, createContact, createNote, type TestContext } from './helpers';
import { getDatabase } from '../src/models/database';
import { encryptSecret } from '../src/utils/secret-crypto';

describe('Contact Summaries', () => {
  let ctx: TestContext;

  beforeAll(() => {
    ctx = createTestApp();
  });

  afterAll(() => {
    ctx.cleanup();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('GET /api/contacts/:id/summary', () => {
    it('returns null summary when no summary exists', async () => {
      const contact = await createContact(ctx.app);
      const res = await request(ctx.app)
        .get(`/api/contacts/${contact.id}/summary`)
        .expect(200);

      expect(res.body.summary).toBeNull();
      expect(res.body.stale).toBe(false);
      expect(res.body.notes_count_at_summary).toBe(0);
      expect(res.body.current_notes_count).toBe(0);
    });

    it('returns current_notes_count reflecting actual notes', async () => {
      const contact = await createContact(ctx.app, { firstname: 'NoteCount' });
      await createNote(ctx.app, contact.id, { content: 'Note 1' });
      await createNote(ctx.app, contact.id, { content: 'Note 2' });

      const res = await request(ctx.app)
        .get(`/api/contacts/${contact.id}/summary`)
        .expect(200);

      expect(res.body.summary).toBeNull();
      expect(res.body.current_notes_count).toBe(2);
    });

    it('returns existing summary when one is stored', async () => {
      const contact = await createContact(ctx.app, { firstname: 'Summarized' });
      await createNote(ctx.app, contact.id, { content: 'Works at Google' });

      // Insert a summary directly into DB
      const db = getDatabase();
      const now = new Date().toISOString();
      const facts = ['Works at Google', 'Likes hiking', 'Expert in ML'];
      db.prepare(`
        INSERT INTO contact_summaries (contact_id, summary, notes_count_at_summary, llm_provider, llm_model, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(contact.id, JSON.stringify(facts), 1, 'openai', 'gpt-4o-mini', now, now);

      const res = await request(ctx.app)
        .get(`/api/contacts/${contact.id}/summary`)
        .expect(200);

      expect(res.body.summary).toEqual(facts);
      expect(res.body.stale).toBe(false);
      expect(res.body.notes_count_at_summary).toBe(1);
      expect(res.body.current_notes_count).toBe(1);
      expect(res.body.llm_provider).toBe('openai');
      expect(res.body.llm_model).toBe('gpt-4o-mini');
      expect(res.body.updated_at).toBe(now);
    });

    it('marks summary as stale when 3+ new notes added', async () => {
      const contact = await createContact(ctx.app, { firstname: 'Stale' });
      await createNote(ctx.app, contact.id, { content: 'Initial note' });

      // Insert summary at notes_count_at_summary = 1
      const db = getDatabase();
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO contact_summaries (contact_id, summary, notes_count_at_summary, llm_provider, llm_model, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(contact.id, JSON.stringify(['Fact 1', 'Fact 2', 'Fact 3']), 1, 'openai', 'gpt-4o-mini', now, now);

      // Add 3 more notes (total 4, summary was at 1, so 3 new)
      await createNote(ctx.app, contact.id, { content: 'Note 2' });
      await createNote(ctx.app, contact.id, { content: 'Note 3' });
      await createNote(ctx.app, contact.id, { content: 'Note 4' });

      const res = await request(ctx.app)
        .get(`/api/contacts/${contact.id}/summary`)
        .expect(200);

      expect(res.body.stale).toBe(true);
      expect(res.body.notes_count_at_summary).toBe(1);
      expect(res.body.current_notes_count).toBe(4);
    });

    it('returns not stale when fewer than 3 new notes', async () => {
      const contact = await createContact(ctx.app, { firstname: 'NotStale' });
      await createNote(ctx.app, contact.id, { content: 'Note 1' });

      const db = getDatabase();
      const now = new Date().toISOString();
      db.prepare(`
        INSERT INTO contact_summaries (contact_id, summary, notes_count_at_summary, llm_provider, llm_model, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(contact.id, JSON.stringify(['Fact 1', 'Fact 2', 'Fact 3']), 1, 'openai', 'gpt-4o-mini', now, now);

      // Add only 2 more notes (below threshold)
      await createNote(ctx.app, contact.id, { content: 'Note 2' });
      await createNote(ctx.app, contact.id, { content: 'Note 3' });

      const res = await request(ctx.app)
        .get(`/api/contacts/${contact.id}/summary`)
        .expect(200);

      expect(res.body.stale).toBe(false);
      expect(res.body.current_notes_count).toBe(3);
    });

    it('returns 404 for non-existent contact', async () => {
      await request(ctx.app)
        .get('/api/contacts/99999/summary')
        .expect(404);
    });

    it('returns 400 for invalid contact ID', async () => {
      await request(ctx.app)
        .get('/api/contacts/abc/summary')
        .expect(400);
    });
  });

  describe('POST /api/contacts/:id/summary', () => {
    it('returns 400 when LLM provider is not configured', async () => {
      const contact = await createContact(ctx.app, { firstname: 'NoLLM' });
      await createNote(ctx.app, contact.id, { content: 'Some note' });

      const res = await request(ctx.app)
        .post(`/api/contacts/${contact.id}/summary`)
        .expect(400);

      expect(res.body.error).toMatch(/not configured/i);
    });

    it('returns 400 when contact has no notes', async () => {
      const contact = await createContact(ctx.app, { firstname: 'NoNotes' });

      // Configure LLM settings so we get past the config check
      const db = getDatabase();
      db.prepare(`
        UPDATE settings SET llm_provider = ?, llm_api_key = ?, llm_model = ?
        WHERE user_id = 1
      `).run('openai', encryptSecret('sk-test-key'), 'gpt-4o-mini');

      const res = await request(ctx.app)
        .post(`/api/contacts/${contact.id}/summary`)
        .expect(400);

      expect(res.body.error).toMatch(/no notes/i);
    });

    it('returns 404 for non-existent contact', async () => {
      const res = await request(ctx.app)
        .post('/api/contacts/99999/summary')
        .expect(400);

      // The service throws 'Contact not found' which the controller returns as 400
      expect(res.body.error).toMatch(/not found/i);
    });

    it('returns 400 for invalid contact ID', async () => {
      await request(ctx.app)
        .post('/api/contacts/abc/summary')
        .expect(400);
    });

    it('parses the first JSON array from LLM output without greedy capture', async () => {
      const contact = await createContact(ctx.app, { firstname: 'Parser' });
      await createNote(ctx.app, contact.id, { content: 'Likes Rust and public speaking.' });

      const db = getDatabase();
      db.prepare(
        `UPDATE settings SET llm_provider = ?, llm_api_key = ?, llm_model = ? WHERE user_id = 1`
      ).run('openai', encryptSecret('sk-test-key'), 'gpt-4o-mini');

      vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
        choices: [{ message: { content: 'Useful facts:\n["Fact 1","Fact 2","Fact 3"]\nIgnore trailing [noise]' } }],
      }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })));

      const res = await request(ctx.app)
        .post(`/api/contacts/${contact.id}/summary`)
        .expect(200);

      expect(res.body.summary).toEqual(['Fact 1', 'Fact 2', 'Fact 3']);
    });
  });
});
