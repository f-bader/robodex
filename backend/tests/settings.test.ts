import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createTestApp, type TestContext } from './helpers';

describe('Settings API', () => {
  let ctx: TestContext;

  beforeAll(() => {
    ctx = createTestApp();
  });

  afterAll(() => {
    ctx.cleanup();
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
});
