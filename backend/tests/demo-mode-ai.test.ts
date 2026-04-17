import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import config from '../src/config';
import { getDatabase } from '../src/models/database';
import { createContact, createNote, createTestApp, type TestContext } from './helpers';

describe('Demo mode AI endpoints', () => {
  let ctx: TestContext;
  let originalDemoMode: boolean;
  let contactId: number;

  beforeAll(async () => {
    ctx = createTestApp();
    originalDemoMode = config.demoMode;
    config.demoMode = true;

    const contact = await createContact(ctx.app, { firstname: 'DemoAI' });
    contactId = contact.id;
    await createNote(ctx.app, contactId, { content: 'Discussed zero trust architectures.' });

    const db = getDatabase();
    db.prepare(
      `UPDATE settings
       SET llm_provider = ?, llm_api_key = ?, llm_model = ?, llm_base_url = ?, llm_suggestion_model = ?
       WHERE user_id = 1`
    ).run('openai', 'demo-key-not-used', 'demo-mode', 'https://demo.local', 'demo-mode');
  });

  afterAll(() => {
    config.demoMode = originalDemoMode;
    ctx.cleanup();
  });

  it('returns simulated contact summaries with a plaintext demo key', async () => {
    const res = await request(ctx.app)
      .post(`/api/contacts/${contactId}/summary`)
      .expect(200);

    expect(Array.isArray(res.body.summary)).toBe(true);
    expect(res.body.summary.length).toBe(3);
  });

  it('returns simulated fun facts with a plaintext demo key', async () => {
    const res = await request(ctx.app)
      .post('/api/dashboard/fun-facts')
      .expect(200);

    expect(Array.isArray(res.body.facts)).toBe(true);
    expect(res.body.facts.length).toBeGreaterThan(0);
  });

  it('returns simulated event enrichment with a plaintext demo key', async () => {
    const res = await request(ctx.app)
      .post('/api/events/enrich')
      .send({ events: [{ name: 'Demo Security Summit' }] })
      .expect(200);

    expect(Array.isArray(res.body.events)).toBe(true);
    expect(res.body.events[0].name).toBe('Demo Security Summit');
  });

  it('returns simulated insight summaries with a plaintext demo key', async () => {
    const res = await request(ctx.app)
      .post('/api/insights/summaries/30d')
      .expect(200);

    expect(typeof res.body.summary.summary).toBe('string');
    expect(res.body.summary.summary.length).toBeGreaterThan(0);
  });
});
