import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import path from 'path';
import fs from 'fs';
import { createTestApp, createContact, type TestContext } from './helpers';

/**
 * Create a minimal valid JPEG buffer using sharp.
 * Optionally include EXIF metadata for testing metadata stripping.
 */
async function createTestJpeg(options?: { withExif?: boolean }): Promise<Buffer> {
  let pipeline = sharp({
    create: {
      width: 2,
      height: 2,
      channels: 3,
      background: { r: 255, g: 0, b: 0 },
    },
  });

  if (options?.withExif) {
    pipeline = pipeline.withMetadata({
      exif: {
        IFD0: {
          ImageDescription: 'secret-metadata-test',
          Software: 'TestSuite',
        },
      },
    });
  }

  return pipeline.jpeg({ quality: 80 }).toBuffer();
}

/** Create a minimal valid PNG buffer using sharp. */
async function createTestPng(): Promise<Buffer> {
  return sharp({
    create: {
      width: 2,
      height: 2,
      channels: 3,
      background: { r: 0, g: 255, b: 0 },
    },
  }).png().toBuffer();
}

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
    it('uploads a JPEG photo successfully', async () => {
      const jpeg = await createTestJpeg();

      const res = await request(ctx.app)
        .post(`/api/contacts/${contactId}/photo`)
        .attach('photo', jpeg, 'test-photo.jpg');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('photoUrl');
      expect(res.body.photoUrl).toContain('/photos/');
    });

    it('uploads a PNG photo successfully', async () => {
      const png = await createTestPng();

      const res = await request(ctx.app)
        .post(`/api/contacts/${contactId}/photo`)
        .attach('photo', png, 'test-photo.png');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('photoUrl');
      expect(res.body.photoUrl).toContain('/photos/');
    });

    it('verifies photo_path is set on the contact', async () => {
      const res = await request(ctx.app).get(`/api/contacts/${contactId}`);
      expect(res.body.photo_path).toBeTruthy();
      expect(res.body.photo_path).toContain('/photos/');
    });

    it('rejects a non-image file renamed to .jpg', async () => {
      const fakeImage = Buffer.from('This is not an image at all, just plain text.');

      const res = await request(ctx.app)
        .post(`/api/contacts/${contactId}/photo`)
        .attach('photo', fakeImage, 'fake.jpg');
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid image file');
    });

    it('strips EXIF metadata from uploaded images', async () => {
      const jpegWithExif = await createTestJpeg({ withExif: true });

      // Verify the source buffer has EXIF data
      const sourceMeta = await sharp(jpegWithExif).metadata();
      expect(sourceMeta.exif).toBeDefined();

      const uploadRes = await request(ctx.app)
        .post(`/api/contacts/${contactId}/photo`)
        .attach('photo', jpegWithExif, 'exif-test.jpg');
      expect(uploadRes.status).toBe(200);

      // Read the stored file from disk and verify EXIF was stripped.
      // The photo controller writes to <project>/uploads/photos/.
      const filename = path.basename(uploadRes.body.photoUrl as string);
      const storedFile = path.resolve(__dirname, '../../uploads/photos', filename);
      expect(fs.existsSync(storedFile)).toBe(true);

      const storedMeta = await sharp(storedFile).metadata();
      expect(storedMeta.exif).toBeUndefined();
    });

    it('returns 400 when no file is provided', async () => {
      const res = await request(ctx.app)
        .post(`/api/contacts/${contactId}/photo`)
        .send({});
      expect(res.status).toBe(400);
    });

    it('returns 404 for non-existent contact', async () => {
      const jpeg = await createTestJpeg();

      const res = await request(ctx.app)
        .post('/api/contacts/99999/photo')
        .attach('photo', jpeg, 'test-photo.jpg');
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
