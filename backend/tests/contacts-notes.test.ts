import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createTestApp, createContact, type TestContext } from './helpers';

describe('Contact Notes API', () => {
  let ctx: TestContext;
  let contactId: number;

  beforeAll(async () => {
    ctx = createTestApp();
    const contact = await createContact(ctx.app, { firstname: 'NoteTest' });
    contactId = contact.id;
  });

  afterAll(() => {
    ctx.cleanup();
  });

  describe('GET /api/contacts/:id/notes', () => {
    it('returns empty array initially', async () => {
      const res = await request(ctx.app).get(`/api/contacts/${contactId}/notes`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(0);
    });
  });

  describe('POST /api/contacts/:id/notes', () => {
    it('creates a note with content only', async () => {
      const res = await request(ctx.app)
        .post(`/api/contacts/${contactId}/notes`)
        .send({ content: 'Had a great meeting today' });
      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
    });

    it('creates a note with content and note_date', async () => {
      const res = await request(ctx.app)
        .post(`/api/contacts/${contactId}/notes`)
        .send({ content: 'Follow-up call', note_date: '2025-03-15' });
      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
    });

    it('accepts an empty optional note_date and falls back to today', async () => {
      const res = await request(ctx.app)
        .post(`/api/contacts/${contactId}/notes`)
        .send({ content: 'Blank note date', note_date: '' });

      expect(res.status).toBe(201);

      const notesRes = await request(ctx.app).get(`/api/contacts/${contactId}/notes`);
      const createdNote = notesRes.body.find((note: { id: number; content: string; note_date: string }) => note.id === res.body.id);
      expect(createdNote.content).toBe('Blank note date');
      expect(createdNote.note_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('returns 400 when content is missing', async () => {
      const res = await request(ctx.app)
        .post(`/api/contacts/${contactId}/notes`)
        .send({});
      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('returns 400 for invalid note_date values', async () => {
      const res = await request(ctx.app)
        .post(`/api/contacts/${contactId}/notes`)
        .send({ content: 'Bad date note', note_date: 'tomorrow-ish' });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/contacts/:id/notes (after creation)', () => {
    it('returns created notes', async () => {
      const res = await request(ctx.app).get(`/api/contacts/${contactId}/notes`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(3);
    });

    it('notes have expected fields', async () => {
      const res = await request(ctx.app).get(`/api/contacts/${contactId}/notes`);
      const note = res.body[0];
      expect(note).toHaveProperty('id');
      expect(note).toHaveProperty('content');
      expect(note).toHaveProperty('note_date');
      expect(note).toHaveProperty('created_at');
    });
  });

  describe('PUT /api/contacts/:id/notes/:noteId', () => {
    it('updates note content', async () => {
      const listRes = await request(ctx.app).get(`/api/contacts/${contactId}/notes`);
      const noteId = listRes.body[0].id;

      const res = await request(ctx.app)
        .put(`/api/contacts/${contactId}/notes/${noteId}`)
        .send({ content: 'Updated meeting notes' });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
    });

    it('updates note_date', async () => {
      const listRes = await request(ctx.app).get(`/api/contacts/${contactId}/notes`);
      const noteId = listRes.body[0].id;

      const res = await request(ctx.app)
        .put(`/api/contacts/${contactId}/notes/${noteId}`)
        .send({ note_date: '2025-04-01' });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
    });

    it('returns 404 for non-existent note', async () => {
      const res = await request(ctx.app)
        .put(`/api/contacts/${contactId}/notes/99999`)
        .send({ content: 'Ghost note' });
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/contacts/:id/notes/:noteId', () => {
    it('deletes a note', async () => {
      const listRes = await request(ctx.app).get(`/api/contacts/${contactId}/notes`);
      const noteId = listRes.body[0].id;

      const res = await request(ctx.app)
        .delete(`/api/contacts/${contactId}/notes/${noteId}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);

      // Verify count decreased
      const afterRes = await request(ctx.app).get(`/api/contacts/${contactId}/notes`);
      expect(afterRes.body.length).toBe(2);
    });

    it('returns 404 for non-existent note', async () => {
      const res = await request(ctx.app)
        .delete(`/api/contacts/${contactId}/notes/99999`);
      expect(res.status).toBe(404);
    });
  });
});
