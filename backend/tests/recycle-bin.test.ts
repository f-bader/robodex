import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createTestApp, createContact, type TestContext } from './helpers';

describe('Recycle Bin API', () => {
  let ctx: TestContext;
  let deletedContactId: number;

  beforeAll(async () => {
    ctx = createTestApp();
  });

  afterAll(() => {
    ctx.cleanup();
  });

  describe('GET /api/recycle-bin (empty)', () => {
    it('returns empty array initially', async () => {
      const res = await request(ctx.app).get('/api/recycle-bin');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(0);
    });
  });

  describe('Soft delete a contact, then manage via recycle bin', () => {
    it('create and soft-delete a contact', async () => {
      const contact = await createContact(ctx.app, { firstname: 'ToDelete' });
      deletedContactId = contact.id;

      // Soft delete
      const delRes = await request(ctx.app).delete(`/api/contacts/${deletedContactId}`);
      expect(delRes.status).toBe(200);
      expect(delRes.body.success).toBe(true);
    });

    it('deleted contact appears in recycle bin', async () => {
      const res = await request(ctx.app).get('/api/recycle-bin');
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(1);
      expect(res.body[0].id).toBe(deletedContactId);
      expect(res.body[0]).toHaveProperty('days_until_deletion');
      expect(res.body[0].days_until_deletion).toBeGreaterThan(0);
    });

    it('deleted contact no longer appears in /api/contacts', async () => {
      const res = await request(ctx.app).get('/api/contacts');
      const found = res.body.contacts.find((c: any) => c.id === deletedContactId);
      expect(found).toBeUndefined();
    });
  });

  describe('POST /api/recycle-bin/:id/restore', () => {
    it('restores a deleted contact', async () => {
      const res = await request(ctx.app)
        .post(`/api/recycle-bin/${deletedContactId}/restore`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
    });

    it('restored contact is back in /api/contacts', async () => {
      const res = await request(ctx.app).get('/api/contacts');
      const found = res.body.contacts.find((c: any) => c.id === deletedContactId);
      expect(found).toBeDefined();
      expect(found.firstname).toBe('ToDelete');
    });

    it('recycle bin is empty again', async () => {
      const res = await request(ctx.app).get('/api/recycle-bin');
      expect(res.body.length).toBe(0);
    });

    it('returns 404 for non-existent contact', async () => {
      const res = await request(ctx.app)
        .post('/api/recycle-bin/99999/restore');
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/recycle-bin/:id (permanent delete)', () => {
    it('permanently deletes a contact', async () => {
      // Soft delete the contact again
      await request(ctx.app).delete(`/api/contacts/${deletedContactId}`);

      // Permanently delete
      const res = await request(ctx.app)
        .delete(`/api/recycle-bin/${deletedContactId}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
    });

    it('contact is gone from recycle bin', async () => {
      const res = await request(ctx.app).get('/api/recycle-bin');
      expect(res.body.length).toBe(0);
    });

    it('contact is gone from contacts', async () => {
      const res = await request(ctx.app).get(`/api/contacts/${deletedContactId}`);
      expect(res.status).toBe(404);
    });

    it('returns 404 for non-existent contact', async () => {
      const res = await request(ctx.app)
        .delete('/api/recycle-bin/99999');
      expect(res.status).toBe(404);
    });
  });
});
