import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createContact, createEvent, createTag, createTestApp, type TestContext } from './helpers';

describe('Network API', () => {
  let ctx: TestContext;

  beforeAll(() => {
    ctx = createTestApp();
  });

  afterAll(() => {
    ctx.cleanup();
  });

  describe('GET /api/network', () => {
    it('returns an empty graph initially', async () => {
      const res = await request(ctx.app).get('/api/network');

      expect(res.status).toBe(200);
      expect(res.body.nodes).toEqual([]);
      expect(res.body.edges).toEqual([]);
      expect(res.body.total_contacts).toBe(0);
      expect(res.body.included_types).toEqual(['contact', 'tag', 'event', 'company']);
    });

    it('returns contact, tag, event, and company nodes with edges', async () => {
      const ada = await createContact(ctx.app, {
        firstname: 'Ada',
        lastname: 'Lovelace',
        company: 'Analytical Engines',
      });
      const grace = await createContact(ctx.app, {
        firstname: 'Grace',
        lastname: 'Hopper',
        company: 'Analytical Engines',
      });
      const vip = await createTag(ctx.app, { name: 'VIP', color: '#123456' });
      const speaker = await createTag(ctx.app, { name: 'Speaker' });
      const event = await createEvent(ctx.app, {
        name: 'Build Stuff Conf',
        event_date: '2026-04-20',
      });

      await request(ctx.app)
        .post(`/api/contacts/${ada.id}/tags`)
        .send({ tag_id: vip.id })
        .expect(200);

      await request(ctx.app)
        .post(`/api/contacts/${grace.id}/tags`)
        .send({ tag_id: vip.id })
        .expect(200);

      await request(ctx.app)
        .post(`/api/contacts/${grace.id}/tags`)
        .send({ tag_id: speaker.id })
        .expect(200);

      await request(ctx.app)
        .post(`/api/events/${event.event.id}/contacts`)
        .send({ contact_id: grace.id, role: 'speaker' })
        .expect(200);

      const res = await request(ctx.app).get('/api/network');

      expect(res.status).toBe(200);
      expect(res.body.total_contacts).toBe(2);

      const contactNodes = res.body.nodes.filter((node: any) => node.type === 'contact');
      const tagNodes = res.body.nodes.filter((node: any) => node.type === 'tag');
      const eventNodes = res.body.nodes.filter((node: any) => node.type === 'event');
      const companyNodes = res.body.nodes.filter((node: any) => node.type === 'company');

      expect(contactNodes).toHaveLength(2);
      expect(tagNodes.map((node: any) => node.label)).toEqual(expect.arrayContaining(['VIP', 'Speaker']));
      expect(eventNodes.map((node: any) => node.label)).toContain('Build Stuff Conf');
      expect(companyNodes).toHaveLength(1);
      expect(companyNodes[0].label).toBe('Analytical Engines');

      const edgeTypes = res.body.edges.map((edge: any) => edge.type);
      expect(edgeTypes).toContain('contact_tag');
      expect(edgeTypes).toContain('contact_event');
      expect(edgeTypes).toContain('contact_company');

      const eventEdge = res.body.edges.find((edge: any) => edge.type === 'contact_event');
      expect(eventEdge.label).toBe('speaker');
    });

    it('searches contacts through related event names and respects type filters', async () => {
      const res = await request(ctx.app)
        .get('/api/network')
        .query({ q: 'build stuff', types: 'contact,tag,company' });

      expect(res.status).toBe(200);
      expect(res.body.total_contacts).toBe(1);
      expect(res.body.nodes.some((node: any) => node.label === 'Grace Hopper')).toBe(true);
      expect(res.body.nodes.some((node: any) => node.type === 'event')).toBe(false);
      expect(res.body.edges.some((edge: any) => edge.type === 'contact_event')).toBe(false);
      expect(res.body.included_types).toEqual(['contact', 'tag', 'company']);
    });

    it('rejects invalid type filters', async () => {
      const res = await request(ctx.app)
        .get('/api/network')
        .query({ types: 'contact,planet' });

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error', 'Invalid network type filter');
    });
  });
});
