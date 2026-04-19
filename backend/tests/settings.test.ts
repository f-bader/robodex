import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import request from 'supertest';
import { createTestApp, type TestContext } from './helpers';
import { getDatabase } from '../src/models/database';
import { runMigrations } from '../src/migrations/migrate';
import { decryptSecret, encryptSecret } from '../src/utils/secret-crypto';

const validPatResponse = {
  exists: true,
  tokenId: 'token-123',
  createdAt: '2026-04-17T08:00:34.643Z',
  expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  lastUsedAt: '2026-04-17T07:57:44.776Z',
  regeneratedAt: '2026-04-17T08:00:34.643Z',
  lifetimeHours: 48,
  scopes: ['conferences:read'],
  defaultLifetimeHours: 24,
  minLifetimeHours: 24,
  maxLifetimeHours: 2160,
  validScopes: ['conferences:read'],
};

describe('Settings API', () => {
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

  describe('GET /api/settings', () => {
    it('returns default settings', async () => {
      // First trigger any authenticated request so AUTH_BYPASS creates the user + settings
      await request(ctx.app).get('/api/auth/me');

      const res = await request(ctx.app).get('/api/settings');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('settings');
      const s = res.body.settings;
      expect(s).toHaveProperty('user_id');
      expect(s).toHaveProperty('email_notifications_enabled');
      expect(s).toHaveProperty('daily_reminder_time');
      expect(s).toHaveProperty('timezone');
    });

    it('has sensible defaults', async () => {
      const res = await request(ctx.app).get('/api/settings');
      const s = res.body.settings;
      expect(s.daily_reminder_time).toBe('08:00');
      expect(s.timezone).toBe('UTC');
    });

    it('masks stored SMTP and LLM secrets', async () => {
      const db = getDatabase();
      db.prepare(
        `UPDATE settings
         SET smtp_password = ?, llm_api_key = ?
         WHERE user_id = 1`
      ).run(encryptSecret('smtp-secret'), encryptSecret('sk-live-secret'));

      const res = await request(ctx.app).get('/api/settings');
      expect(res.status).toBe(200);
      expect(res.body.settings.smtp_password).toBe('********');
      expect(res.body.settings.llm_api_key).toBe('********');
    });
  });

  describe('PUT /api/settings (snake_case)', () => {
    it('updates settings with snake_case keys', async () => {
      const res = await request(ctx.app)
        .put('/api/settings')
        .send({
          email_notifications_enabled: false,
          daily_reminder_time: '09:30',
          timezone: 'America/New_York',
        });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
    });

    it('persists the updates', async () => {
      const res = await request(ctx.app).get('/api/settings');
      const s = res.body.settings;
      expect(s.email_notifications_enabled).toBe(0); // SQLite stores as int
      expect(s.daily_reminder_time).toBe('09:30');
      expect(s.timezone).toBe('America/New_York');
    });
  });

  describe('PUT /api/settings (camelCase)', () => {
    it('updates settings with camelCase keys', async () => {
      const res = await request(ctx.app)
        .put('/api/settings')
        .send({
          emailEnabled: true,
          dailyReminderTime: '07:00',
          smtpHost: 'smtp.example.com',
          smtpPort: 465,
          smtpUser: 'alerts@example.com',
          smtpPassword: 'secret',
          emailFrom: 'noreply@example.com',
          llmProvider: 'openai',
          llmApiKey: 'sk-secret',
          llmModel: 'gpt-4o-mini',
        });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
    });

    it('persists camelCase updates', async () => {
      const res = await request(ctx.app).get('/api/settings');
      const s = res.body.settings;
      expect(s.email_notifications_enabled).toBe(1);
      expect(s.daily_reminder_time).toBe('07:00');
      expect(s.smtp_host).toBe('smtp.example.com');
      expect(s.smtp_port).toBe(465);
      expect(s.smtp_user).toBe('alerts@example.com');
      expect(s.smtp_password).toBe('********'); // Masked in API response (M6)
      expect(s.smtp_from).toBe('noreply@example.com');
      expect(s.llm_provider).toBe('openai');
      expect(s.llm_api_key).toBe('********');
      expect(s.llm_model).toBe('gpt-4o-mini');
    });

    it('stores SMTP and LLM secrets encrypted at rest', async () => {
      const db = getDatabase();
      const row = db.prepare(
        'SELECT smtp_password, llm_api_key FROM settings WHERE user_id = 1'
      ).get() as { smtp_password: string; llm_api_key: string };

      expect(row.smtp_password).toBeTruthy();
      expect(row.smtp_password).not.toBe('secret');
      expect(decryptSecret(row.smtp_password)).toBe('secret');
      expect(row.llm_api_key).toBeTruthy();
      expect(row.llm_api_key).not.toBe('sk-secret');
      expect(decryptSecret(row.llm_api_key)).toBe('sk-secret');
    });

    it('rejects blocked private LLM base URLs for non-ollama providers', async () => {
      const res = await request(ctx.app)
        .put('/api/settings')
        .send({
          llmProvider: 'openai',
          llmBaseUrl: 'http://169.254.169.254/latest/meta-data',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/blocked private address/i);
    });

    it('allows localhost LLM base URLs for ollama', async () => {
      const res = await request(ctx.app)
        .put('/api/settings')
        .send({
          llmProvider: 'ollama',
          llmBaseUrl: 'http://localhost:11434',
        });

      expect(res.status).toBe(200);
    });
  });

  describe('PUT /api/settings (empty body)', () => {
    it('succeeds with no changes', async () => {
      const res = await request(ctx.app)
        .put('/api/settings')
        .send({});
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
    });
  });

  describe('WhereMyMVPs token management', () => {
    it('does not expose token storage columns in general settings', async () => {
      const db = getDatabase();
      db.prepare(
        `UPDATE settings
         SET wmm_token_encrypted = ?, wmm_token_token_id = ?, wmm_token_expires_at = ?, wmm_token_regenerated_at = ?
         WHERE user_id = 1`
      ).run('encrypted', 'token-123', '2026-04-19T08:00:34.643Z', '2026-04-17T08:00:34.643Z');

      const res = await request(ctx.app).get('/api/settings');
      expect(res.status).toBe(200);
      expect(res.body.settings.wmm_token_encrypted).toBeUndefined();
      expect(res.body.settings.wmm_token_token_id).toBeUndefined();
      expect(res.body.settings.wmm_token_expires_at).toBeUndefined();
      expect(res.body.settings.wmm_token_regenerated_at).toBeUndefined();
    });

    it('returns missing-token status when no token is stored', async () => {
      const db = getDatabase();
      db.prepare(
        `UPDATE settings
         SET wmm_token_encrypted = NULL, wmm_token_token_id = NULL, wmm_token_expires_at = NULL, wmm_token_regenerated_at = NULL
         WHERE user_id = 1`
      ).run();

      const res = await request(ctx.app).get('/api/settings/wheremymvps');
      expect(res.status).toBe(200);
      expect(res.body.configured).toBe(false);
      expect(res.body.needs_token).toBe(true);
      expect(res.body.can_manage_in_ui).toBe(true);
    });

    it('stores a validated token encrypted', async () => {
      vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(validPatResponse), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })));

      const res = await request(ctx.app)
        .put('/api/settings/wheremymvps/token')
        .send({ token: 'ctpat_demo_765085f2631bb68b_a000a63a61403b9ea3e3cf4102ceefe017538babe2658a568bd1152778d1895a' });

      expect(res.status).toBe(200);
      expect(res.body.valid).toBe(true);
      expect(res.body.expires_at).toBe(validPatResponse.expiresAt);

      const db = getDatabase();
      const row = db.prepare('SELECT wmm_token_encrypted FROM settings WHERE user_id = 1').get() as { wmm_token_encrypted: string };
      expect(row.wmm_token_encrypted).toBeTruthy();
      expect(decryptSecret(row.wmm_token_encrypted)).toBe('ctpat_demo_765085f2631bb68b_a000a63a61403b9ea3e3cf4102ceefe017538babe2658a568bd1152778d1895a');
    });

    it('migrates legacy plaintext SMTP and LLM secrets to encrypted storage', async () => {
      const db = getDatabase();
      db.prepare(
        `UPDATE settings
         SET smtp_password = ?, llm_api_key = ?
         WHERE user_id = 1`
      ).run('legacy-smtp-secret', 'legacy-llm-key');
      db.prepare('DELETE FROM migrations WHERE name = ?').run('009_encrypt_stored_settings_secrets');

      runMigrations();

      const row = db.prepare(
        'SELECT smtp_password, llm_api_key FROM settings WHERE user_id = 1'
      ).get() as { smtp_password: string; llm_api_key: string };

      expect(row.smtp_password).not.toBe('legacy-smtp-secret');
      expect(row.llm_api_key).not.toBe('legacy-llm-key');
      expect(decryptSecret(row.smtp_password)).toBe('legacy-smtp-secret');
      expect(decryptSecret(row.llm_api_key)).toBe('legacy-llm-key');
    });
  });
});
