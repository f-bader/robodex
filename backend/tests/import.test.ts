import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createTestApp, createTag, type TestContext } from './helpers';

describe('Import Contacts API', () => {
  let ctx: TestContext;

  beforeAll(() => {
    ctx = createTestApp();
  });

  afterAll(() => {
    ctx.cleanup();
  });

  describe('POST /api/contacts/import', () => {
    it('rejects request with no contacts', async () => {
      const res = await request(ctx.app)
        .post('/api/contacts/import')
        .send({});
      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('rejects request with empty contacts array', async () => {
      const res = await request(ctx.app)
        .post('/api/contacts/import')
        .send({ contacts: [] });
      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('imports a single contact with minimal fields', async () => {
      const res = await request(ctx.app)
        .post('/api/contacts/import')
        .send({
          contacts: [{ firstname: 'Alice' }],
        });
      expect(res.status).toBe(201);
      expect(res.body.imported).toBe(1);
      expect(res.body.failed).toBe(0);
      expect(res.body.photos_queued).toBe(0);
      expect(res.body.tags_created).toEqual([]);
    });

    it('imports a contact with all fields', async () => {
      const res = await request(ctx.app)
        .post('/api/contacts/import')
        .send({
          contacts: [
            {
              firstname: 'Bob',
              lastname: 'Smith',
              title: 'CTO',
              company: 'Acme Corp',
              email: 'bob@acme.com',
              birthday: '1990-05-15',
            },
          ],
        });
      expect(res.status).toBe(201);
      expect(res.body.imported).toBe(1);

      // Verify the contact was actually created
      const listRes = await request(ctx.app).get('/api/contacts');
      const bob = listRes.body.contacts.find(
        (c: { firstname: string }) => c.firstname === 'Bob',
      );
      expect(bob).toBeDefined();
      expect(bob.lastname).toBe('Smith');
      expect(bob.title).toBe('CTO');
      expect(bob.company).toBe('Acme Corp');
      expect(bob.email).toBe('bob@acme.com');
      expect(bob.birthday).toBe('1990-05-15');
    });

    it('returns 400 for invalid imported date fields', async () => {
      const res = await request(ctx.app)
        .post('/api/contacts/import')
        .send({
          contacts: [{ firstname: 'BadImportDate', birthday: '32/13/2025' }],
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBeDefined();
    });

    it('creates tags that do not exist yet', async () => {
      const res = await request(ctx.app)
        .post('/api/contacts/import')
        .send({
          contacts: [
            {
              firstname: 'Carol',
              tag_names: ['Friends', 'Colleagues'],
            },
          ],
        });
      expect(res.status).toBe(201);
      expect(res.body.imported).toBe(1);
      expect(res.body.tags_created).toContain('Friends');
      expect(res.body.tags_created).toContain('Colleagues');

      // Verify tags exist
      const tagsRes = await request(ctx.app).get('/api/tags');
      const tagNames = tagsRes.body.map((t: { name: string }) => t.name);
      expect(tagNames).toContain('Friends');
      expect(tagNames).toContain('Colleagues');
    });

    it('reuses existing tags (case-insensitive)', async () => {
      // Create a tag first
      await createTag(ctx.app, { name: 'Existing' });

      const res = await request(ctx.app)
        .post('/api/contacts/import')
        .send({
          contacts: [
            {
              firstname: 'Dave',
              tag_names: ['existing', 'NewTag'],
            },
          ],
        });
      expect(res.status).toBe(201);
      expect(res.body.imported).toBe(1);
      // 'existing' should not appear in tags_created since it already exists
      expect(res.body.tags_created).not.toContain('existing');
      expect(res.body.tags_created).toContain('NewTag');
    });

    it('imports multiple contacts at once', async () => {
      const res = await request(ctx.app)
        .post('/api/contacts/import')
        .send({
          contacts: [
            { firstname: 'Multi1' },
            { firstname: 'Multi2', lastname: 'Last2' },
            { firstname: 'Multi3', email: 'multi3@test.com' },
          ],
        });
      expect(res.status).toBe(201);
      expect(res.body.imported).toBe(3);
      expect(res.body.failed).toBe(0);
    });

    it('skips contacts with no first name', async () => {
      const res = await request(ctx.app)
        .post('/api/contacts/import')
        .send({
          contacts: [
            { firstname: 'Valid' },
            { firstname: '', lastname: 'NoFirstName' },
            { firstname: '  ', company: 'BlankName Inc' },
          ],
        });
      expect(res.status).toBe(201);
      expect(res.body.imported).toBe(1);
      expect(res.body.failed).toBe(2);
      expect(res.body.errors).toBeDefined();
      expect(res.body.errors.length).toBe(2);
    });

    it('trims whitespace from fields', async () => {
      const res = await request(ctx.app)
        .post('/api/contacts/import')
        .send({
          contacts: [
            {
              firstname: '  Trimmed  ',
              lastname: '  Last  ',
              email: ' trimmed@test.com ',
              company: ' TrimCo ',
              title: ' Boss ',
            },
          ],
        });
      expect(res.status).toBe(201);
      expect(res.body.imported).toBe(1);

      // Verify trimmed values
      const listRes = await request(ctx.app).get('/api/contacts');
      const trimmed = listRes.body.contacts.find(
        (c: { firstname: string }) => c.firstname === 'Trimmed',
      );
      expect(trimmed).toBeDefined();
      expect(trimmed.lastname).toBe('Last');
      expect(trimmed.email).toBe('trimmed@test.com');
      expect(trimmed.company).toBe('TrimCo');
      expect(trimmed.title).toBe('Boss');
    });

    it('queues photo downloads when photo_url is provided', async () => {
      const res = await request(ctx.app)
        .post('/api/contacts/import')
        .send({
          contacts: [
            {
              firstname: 'PhotoPerson',
              photo_url: 'https://example.com/photo.jpg',
            },
          ],
        });
      expect(res.status).toBe(201);
      expect(res.body.imported).toBe(1);
      expect(res.body.photos_queued).toBe(1);
    });

    it('shares tags across multiple imported contacts', async () => {
      const res = await request(ctx.app)
        .post('/api/contacts/import')
        .send({
          contacts: [
            { firstname: 'SharedTag1', tag_names: ['SharedLabel'] },
            { firstname: 'SharedTag2', tag_names: ['SharedLabel'] },
          ],
        });
      expect(res.status).toBe(201);
      expect(res.body.imported).toBe(2);
      // SharedLabel should only appear once in tags_created
      const sharedCount = res.body.tags_created.filter(
        (t: string) => t === 'SharedLabel',
      ).length;
      expect(sharedCount).toBeLessThanOrEqual(1);

      // Both contacts should have the tag
      const listRes = await request(ctx.app).get('/api/contacts');
      const st1 = listRes.body.contacts.find(
        (c: { firstname: string }) => c.firstname === 'SharedTag1',
      );
      const st2 = listRes.body.contacts.find(
        (c: { firstname: string }) => c.firstname === 'SharedTag2',
      );
      expect(st1.tags.some((t: { name: string }) => t.name === 'SharedLabel')).toBe(true);
      expect(st2.tags.some((t: { name: string }) => t.name === 'SharedLabel')).toBe(true);
    });

    it('rejects more than 1000 contacts', async () => {
      const contacts = Array.from({ length: 1001 }, (_, i) => ({
        firstname: `Bulk${i}`,
      }));
      const res = await request(ctx.app)
        .post('/api/contacts/import')
        .send({ contacts });
      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });
  });
});
