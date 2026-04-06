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

  it('POST /api/auth/setup/recovery-phrase creates user and returns phrase', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/setup/recovery-phrase');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body).toHaveProperty('user_id');
    expect(res.body).toHaveProperty('recovery_phrase');
    // Recovery phrase should be 6 words
    const words = res.body.recovery_phrase.split(' ');
    expect(words.length).toBe(6);
    // Token is in httpOnly cookie
    expect(res.headers['set-cookie']).toBeDefined();
    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((c: string) => c.startsWith('token='))).toBe(true);
  });

  it('POST /api/auth/setup/recovery-phrase again returns 400 (user exists)', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/setup/recovery-phrase');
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

  // Setup email works during setup flow (user exists but no passkey yet)
  it('POST /api/auth/setup/email without user_id returns 400', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/setup/email')
      .send({});
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  it('POST /api/auth/setup/email during setup returns success', async () => {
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
  // Recovery phrase
  // -----------------------------------------------------------------------

  describe('Recovery phrase', () => {
    it('POST /api/auth/recovery/verify without phrase returns 400', async () => {
      const res = await request(ctx.app)
        .post('/api/auth/recovery/verify')
        .send({});
      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('error');
    });

    it('POST /api/auth/recovery/verify with wrong phrase returns 401', async () => {
      const res = await request(ctx.app)
        .post('/api/auth/recovery/verify')
        .send({ recovery_phrase: 'wrong phrase that is not valid' });
      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });

    it('POST /api/auth/recovery-phrase/regenerate returns new phrase', async () => {
      const res = await request(ctx.app)
        .post('/api/auth/recovery-phrase/regenerate');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body).toHaveProperty('recovery_phrase');
      const words = res.body.recovery_phrase.split(' ');
      expect(words.length).toBe(6);
    });
  });

  // -----------------------------------------------------------------------
  // Setup email (only allowed during initial setup, before passkey is
  // registered).  In AUTH_BYPASS mode a dummy passkey exists, so the
  // endpoint correctly returns 403 "Setup already complete".
  // -----------------------------------------------------------------------

  describe('Setup email', () => {
    it('POST /api/auth/setup/email returns 403 when setup is already complete', async () => {
      // Trigger dev user + dummy passkey creation via auth bypass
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
      expect(res.status).toBe(403);
      expect(res.body).toHaveProperty('error');
    });
  });
});
