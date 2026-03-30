import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createTestApp, type TestContext } from './helpers';

/**
 * Auth tests are split into two top-level describes because they need
 * separate Express app instances (AUTH_BYPASS=true vs false).
 * The DB singleton means only one can be active at a time.
 */

// =========================================================================
// Part 1: Real auth flow (AUTH_BYPASS=false, fresh DB with no user)
// =========================================================================

describe('Auth API - Setup (no bypass)', () => {
  let ctx: TestContext;

  beforeAll(() => {
    process.env.AUTH_BYPASS = 'false';
    ctx = createTestApp();
    process.env.AUTH_BYPASS = 'true'; // restore for later suites
  });

  afterAll(() => {
    ctx.cleanup();
  });

  it('GET /api/auth/setup/init shows no user initially', async () => {
    const res = await request(ctx.app).get('/api/auth/setup/init');
    expect(res.status).toBe(200);
    expect(res.body.has_user).toBe(false);
    expect(res.body.setup_complete).toBe(false);
  });

  it('POST /api/auth/setup/password without password returns 400', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/setup/password')
      .send({});
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  it('POST /api/auth/setup/password creates user and returns token', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/setup/password')
      .send({ password: 'TestPassword123!' });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body).toHaveProperty('user_id');
    expect(res.body).toHaveProperty('token');
    expect(typeof res.body.token).toBe('string');
  });

  it('POST /api/auth/setup/password again returns 400 (user exists)', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/setup/password')
      .send({ password: 'AnotherPassword123!' });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain('already exists');
  });

  it('GET /api/auth/setup/init now shows has_user=true', async () => {
    const res = await request(ctx.app).get('/api/auth/setup/init');
    expect(res.status).toBe(200);
    expect(res.body.has_user).toBe(true);
  });

  it('GET /api/auth/me without token returns 401', async () => {
    const res = await request(ctx.app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('code', 'NO_TOKEN');
  });
});

// =========================================================================
// Part 2: Authenticated endpoints (AUTH_BYPASS=true)
// =========================================================================

describe('Auth API - Authenticated', () => {
  let ctx: TestContext;

  beforeAll(() => {
    ctx = createTestApp();
  });

  afterAll(() => {
    ctx.cleanup();
  });

  describe('Setup - check status', () => {
    it('GET /api/auth/setup/init returns setup status', async () => {
      const res = await request(ctx.app).get('/api/auth/setup/init');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('setup_complete');
      expect(res.body).toHaveProperty('has_user');
      expect(typeof res.body.setup_complete).toBe('boolean');
      expect(typeof res.body.has_user).toBe('boolean');
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns current user info', async () => {
      // Make any authenticated request first to trigger dev user creation
      await request(ctx.app).get('/api/tags');
      const res = await request(ctx.app).get('/api/auth/me');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('user');
      expect(res.body.user).toHaveProperty('id');
      expect(res.body.user).toHaveProperty('username', 'user');
    });
  });

  describe('POST /api/auth/logout', () => {
    it('returns success', async () => {
      const res = await request(ctx.app).post('/api/auth/logout');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
    });
  });

  // -----------------------------------------------------------------------
  // Session management
  // -----------------------------------------------------------------------

  describe('Sessions', () => {
    it('GET /api/auth/sessions returns array', async () => {
      const res = await request(ctx.app).get('/api/auth/sessions');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('DELETE /api/auth/sessions/:id with non-existent ID returns 404', async () => {
      const res = await request(ctx.app).delete('/api/auth/sessions/99999');
      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
    });

    it('POST /api/auth/sessions/revoke-others returns success', async () => {
      const res = await request(ctx.app).post('/api/auth/sessions/revoke-others');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
      expect(res.body).toHaveProperty('revoked_count');
      expect(typeof res.body.revoked_count).toBe('number');
    });
  });

  // -----------------------------------------------------------------------
  // Passkey management
  // -----------------------------------------------------------------------

  describe('Passkeys', () => {
    it('GET /api/auth/passkeys returns array', async () => {
      const res = await request(ctx.app).get('/api/auth/passkeys');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      // AUTH_BYPASS creates a dummy passkey
      expect(res.body.length).toBeGreaterThanOrEqual(1);
    });

    it('each passkey has expected fields', async () => {
      const res = await request(ctx.app).get('/api/auth/passkeys');
      const passkey = res.body[0];
      expect(passkey).toHaveProperty('id');
      expect(passkey).toHaveProperty('device_name');
      expect(passkey).toHaveProperty('created_at');
    });

    it('POST /api/auth/passkeys/register/verify without credential returns 400', async () => {
      const res = await request(ctx.app)
        .post('/api/auth/passkeys/register/verify')
        .send({});
      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('DELETE /api/auth/passkeys/:id with non-existent ID returns 404', async () => {
      const res = await request(ctx.app).delete('/api/auth/passkeys/99999');
      expect(res.status).toBe(404);
      expect(res.body).toHaveProperty('error');
    });
  });

  // -----------------------------------------------------------------------
  // Setup email (no auth required, but needs a user in the DB)
  // -----------------------------------------------------------------------

  describe('Setup email', () => {
    it('POST /api/auth/setup/email without user_id returns 400', async () => {
      const res = await request(ctx.app)
        .post('/api/auth/setup/email')
        .send({});
      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('POST /api/auth/setup/email with valid data returns success', async () => {
      // Ensure the dev user exists first (trigger auth bypass)
      await request(ctx.app).get('/api/tags');
      const res = await request(ctx.app)
        .post('/api/auth/setup/email')
        .send({
          user_id: 1,
          smtpHost: 'smtp.test.com',
          smtpPort: 587,
          smtpUser: 'user@test.com',
          smtpPassword: 'password',
          emailFrom: 'noreply@test.com',
          emailEnabled: true,
        });
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('success', true);
    });
  });
});
