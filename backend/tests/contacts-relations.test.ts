import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import {
  createTestApp,
  createContact,
  createTag,
  createAttribute,
  createEvent,
  type TestContext,
} from './helpers';

describe('Contact Relations API', () => {
  let ctx: TestContext;
  let contactId: number;
  let tagId: number;
  let attrId: number;

  beforeAll(async () => {
    ctx = createTestApp();
    const contact = await createContact(ctx.app, { firstname: 'RelTest' });
    contactId = contact.id;
    const tag = await createTag(ctx.app, { name: 'RelTag' });
    tagId = tag.id;
    const attr = await createAttribute(ctx.app, { name: 'RelAttr' });
    attrId = attr.id;
  });

  afterAll(() => {
    ctx.cleanup();
  });

  // -----------------------------------------------------------------------
  // Tag linking
  // -----------------------------------------------------------------------

  describe('POST /api/contacts/:id/tags', () => {
    it('adds a tag to a contact', async () => {
      const res = await request(ctx.app)
        .post(`/api/contacts/${contactId}/tags`)
        .send({ tag_id: tagId });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
    });

    it('verifies the tag is associated', async () => {
      const res = await request(ctx.app).get(`/api/contacts/${contactId}`);
      expect(res.status).toBe(200);
      expect(res.body.tags.length).toBe(1);
      expect(res.body.tags[0].id).toBe(tagId);
    });
  });

  describe('DELETE /api/contacts/:id/tags/:tagId', () => {
    it('removes a tag from a contact', async () => {
      const res = await request(ctx.app)
        .delete(`/api/contacts/${contactId}/tags/${tagId}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
    });

    it('verifies the tag is removed', async () => {
      const res = await request(ctx.app).get(`/api/contacts/${contactId}`);
      expect(res.body.tags.length).toBe(0);
    });
  });

  // -----------------------------------------------------------------------
  // Attribute linking
  // -----------------------------------------------------------------------

  describe('POST /api/contacts/:id/attributes', () => {
    it('adds an attribute to a contact', async () => {
      const res = await request(ctx.app)
        .post(`/api/contacts/${contactId}/attributes`)
        .send({ attribute_id: attrId });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
    });

    it('verifies the attribute is associated', async () => {
      const res = await request(ctx.app).get(`/api/contacts/${contactId}`);
      expect(res.body.attributes.length).toBe(1);
      expect(res.body.attributes[0].id).toBe(attrId);
    });
  });

  describe('DELETE /api/contacts/:id/attributes/:attributeId', () => {
    it('removes an attribute from a contact', async () => {
      const res = await request(ctx.app)
        .delete(`/api/contacts/${contactId}/attributes/${attrId}`);
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
    });

    it('verifies the attribute is removed', async () => {
      const res = await request(ctx.app).get(`/api/contacts/${contactId}`);
      expect(res.body.attributes.length).toBe(0);
    });
  });

  // -----------------------------------------------------------------------
  // Contact events
  // -----------------------------------------------------------------------

  describe('GET /api/contacts/:id/events', () => {
    it('returns empty array when no events are linked', async () => {
      const res = await request(ctx.app)
        .get(`/api/contacts/${contactId}/events`);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(0);
    });

    it('returns linked events after linking', async () => {
      const event = await createEvent(ctx.app, { name: 'Conf 2025' });

      // Link contact to event
      await request(ctx.app)
        .post(`/api/events/${event.event.id}/contacts`)
        .send({ contact_id: contactId, role: 'Speaker' });

      const res = await request(ctx.app)
        .get(`/api/contacts/${contactId}/events`);
      expect(res.status).toBe(200);
      expect(res.body.length).toBe(1);
    });
  });
});
