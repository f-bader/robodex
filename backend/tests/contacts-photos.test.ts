import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import path from 'path';
import { createTestApp, createContact, type TestContext } from './helpers';

describe('Contact Photos API', () => {
  let ctx: TestContext;
  let contactId: number;

  beforeAll(async () => {
    ctx = createTestApp();
    const contact = await createContact(ctx.app, { firstname: 'PhotoTest' });
    contactId = contact.id;
  });

  afterAll(() => {
    ctx.cleanup();
  });

  describe('POST /api/contacts/:id/photo', () => {
    it('uploads a photo successfully', async () => {
      // Create a minimal valid JPEG buffer (smallest valid JPEG)
      const jpegHeader = Buffer.from([
        0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46,
        0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01,
        0x00, 0x01, 0x00, 0x00, 0xff, 0xd9,
      ]);

      const res = await request(ctx.app)
        .post(`/api/contacts/${contactId}/photo`)
        .attach('photo', jpegHeader, 'test-photo.jpg');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('photoUrl');
      expect(res.body.photoUrl).toContain('/photos/');
    });

    it('verifies photo_path is set on the contact', async () => {
      const res = await request(ctx.app).get(`/api/contacts/${contactId}`);
      expect(res.body.photo_path).toBeTruthy();
      expect(res.body.photo_path).toContain('/photos/');
    });

    it('returns 400 when no file is provided', async () => {
      const res = await request(ctx.app)
        .post(`/api/contacts/${contactId}/photo`)
        .send({});
      expect(res.status).toBe(400);
    });

    it('returns 404 for non-existent contact', async () => {
      const jpegHeader = Buffer.from([
        0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46,
        0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01,
        0x00, 0x01, 0x00, 0x00, 0xff, 0xd9,
      ]);

      const res = await request(ctx.app)
        .post('/api/contacts/99999/photo')
        .attach('photo', jpegHeader, 'test-photo.jpg');
      expect(res.status).toBe(404);
    });
  });

  describe('DELETE /api/contacts/:id/photo', () => {
    it('deletes the photo', async () => {
      const res = await request(ctx.app)
        .delete(`/api/contacts/${contactId}/photo`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
    });

    it('verifies photo_path is cleared', async () => {
      const res = await request(ctx.app).get(`/api/contacts/${contactId}`);
      expect(res.body.photo_path).toBeFalsy();
    });

    it('returns 404 for non-existent contact', async () => {
      const res = await request(ctx.app)
        .delete('/api/contacts/99999/photo');
      expect(res.status).toBe(404);
    });
  });
});
