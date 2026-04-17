import bcrypt from 'bcrypt';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { Request } from 'express';
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import type {
  RegistrationResponseJSON,
  AuthenticationResponseJSON,
} from '../types/simplewebauthn.d';
import { getDatabase } from '../models/database';
import config from '../config';
import { getClientIP, hashIP, hashToken } from '../utils/ip';
import { generateRecoveryPhrase } from '../utils/recovery-phrase';
import logger from '../utils/logger';
import { encryptOptionalSecret } from '../utils/secret-crypto';

const RP_NAME = 'Robodex';
const RP_ID = process.env.RP_ID || 'localhost';
const ORIGIN = process.env.ORIGIN || `http://localhost:${config.port}`;
const MAX_USER_AGENT_LENGTH = 255;

// In-memory challenge storage with TTL (5 minute expiry)
const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const MAX_STORED_CHALLENGES = 1000;
const challengeStore = new Map<string, { challenge: string; expiresAt: number }>();

function pruneExpiredChallenges(): void {
  const now = Date.now();

  for (const [key, entry] of challengeStore.entries()) {
    if (entry.expiresAt <= now) {
      challengeStore.delete(key);
    }
  }

  while (challengeStore.size > MAX_STORED_CHALLENGES) {
    const oldestKey = challengeStore.keys().next().value;
    if (!oldestKey) {
      break;
    }

    challengeStore.delete(oldestKey);
  }
}

function setChallenge(key: string, challenge: string): void {
  pruneExpiredChallenges();
  challengeStore.set(key, { challenge, expiresAt: Date.now() + CHALLENGE_TTL_MS });
}

function getChallenge(key: string): string | undefined {
  pruneExpiredChallenges();
  const entry = challengeStore.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    challengeStore.delete(key);
    return undefined;
  }
  return entry.challenge;
}

function popChallenge(key: string): string | undefined {
  const challenge = getChallenge(key);
  if (challenge) {
    challengeStore.delete(key);
  }

  return challenge;
}

function deleteChallenge(key: string): void {
  challengeStore.delete(key);
}

export class AuthService {
  /**
   * Check if setup is complete
   */
  static isSetupComplete(): boolean {
    const db = getDatabase();
    const user = db.prepare('SELECT id FROM users LIMIT 1').get() as { id: number } | undefined;
    
    if (!user) {
      return false;
    }
    
    // Setup is only complete if user has at least one passkey
    const passkey = db.prepare('SELECT id FROM passkeys WHERE user_id = ? LIMIT 1').get(user.id);
    return !!passkey;
  }

  /**
   * Check if a user exists
   */
  static hasUser(): boolean {
    const db = getDatabase();
    const user = db.prepare('SELECT id FROM users LIMIT 1').get();
    return !!user;
  }

  /**
   * Create initial user with auto-generated recovery phrase.
   * Returns the user ID and the plaintext recovery phrase (shown once to user).
   */
  static async createUser(username: string): Promise<{ userId: number; recoveryPhrase: string }> {
    const db = getDatabase();
    const recoveryPhrase = generateRecoveryPhrase();
    const recoveryPhraseHash = await bcrypt.hash(recoveryPhrase, 12);

    const result = db
      .prepare(
        `INSERT INTO users (username, recovery_phrase_hash) 
         VALUES (?, ?)`
      )
      .run(username, recoveryPhraseHash);

    // Create default settings
    db.prepare(
      `INSERT INTO settings (user_id) VALUES (?)`
    ).run(result.lastInsertRowid);

    logger.info(`User created: ${username} (ID: ${result.lastInsertRowid})`);
    return {
      userId: result.lastInsertRowid as number,
      recoveryPhrase,
    };
  }

  /**
   * Verify a recovery phrase against the stored hash.
   * Returns user info on success, throws on failure.
   */
  static async verifyRecoveryPhrase(phrase: string): Promise<{ userId: number; username: string }> {
    const db = getDatabase();
    const user = db.prepare(
      'SELECT id, username, recovery_phrase_hash FROM users LIMIT 1'
    ).get() as { id: number; username: string; recovery_phrase_hash: string } | undefined;

    if (!user || !user.recovery_phrase_hash) {
      throw new Error('No user found');
    }

    const valid = await bcrypt.compare(phrase.trim().toLowerCase(), user.recovery_phrase_hash);
    if (!valid) {
      throw new Error('Invalid recovery phrase');
    }

    return { userId: user.id, username: user.username };
  }

  /**
   * Regenerate recovery phrase for an existing user.
   * Returns the new plaintext recovery phrase (shown once to user).
   */
  static async regenerateRecoveryPhrase(userId: number): Promise<string> {
    const db = getDatabase();
    const recoveryPhrase = generateRecoveryPhrase();
    const recoveryPhraseHash = await bcrypt.hash(recoveryPhrase, 12);

    const result = db
      .prepare('UPDATE users SET recovery_phrase_hash = ? WHERE id = ?')
      .run(recoveryPhraseHash, userId);

    if (result.changes === 0) {
      throw new Error('User not found');
    }

    logger.info(`Recovery phrase regenerated for user ${userId}`);
    return recoveryPhrase;
  }

  /**
   * Generate WebAuthn registration options
   */
  static async generatePasskeyRegistrationOptions(userId: number) {
    const db = getDatabase();
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;

    if (!user) {
      throw new Error('User not found');
    }

    // Get existing passkeys for this user
    const passkeys = db
      .prepare('SELECT credential_id FROM passkeys WHERE user_id = ?')
      .all(userId);

    // Convert userId to Uint8Array for v13 API
    const userIdBuffer = new TextEncoder().encode(String(userId));

    try {
      const options = await generateRegistrationOptions({
        rpName: RP_NAME,
        rpID: RP_ID,
        userID: userIdBuffer,
        userName: user.username,
        attestationType: 'none',
        excludeCredentials: passkeys.map((pk: any) => ({
          id: pk.credential_id, // Already base64url-encoded in database
        })),
        authenticatorSelection: {
          residentKey: 'preferred',
          userVerification: 'preferred',
        },
      });

      // Store challenge for verification
      const challengeKey = `reg_${userId}`;
      setChallenge(challengeKey, options.challenge);

      return options;
    } catch (error) {
      logger.error('Error generating registration options:', error);
      throw error;
    }
  }

  /**
   * Verify and save passkey registration
   */
  static async verifyPasskeyRegistration(
    userId: number,
    credential: RegistrationResponseJSON,
    deviceName?: string
  ): Promise<number> {
    const db = getDatabase();

    // Get stored challenge
    const expectedChallenge = getChallenge(`reg_${userId}`);
    
    if (!expectedChallenge) {
      throw new Error('Challenge not found or expired');
    }

    const verification = await verifyRegistrationResponse({
      response: credential,
      expectedChallenge: expectedChallenge,
      expectedOrigin: ORIGIN,
      expectedRPID: RP_ID,
    });

    if (!verification.verified || !verification.registrationInfo) {
      throw new Error('Passkey verification failed');
    }

    // Clear the challenge after successful verification
    deleteChallenge(`reg_${userId}`);

    const { credential: registeredCredential } = verification.registrationInfo;

    // Save passkey
    const result = db
      .prepare(
        `INSERT INTO passkeys 
         (user_id, credential_id, public_key, counter, device_name) 
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(
        userId,
        registeredCredential.id, // Already base64url-encoded in v13
        Buffer.from(registeredCredential.publicKey).toString('base64'),
        registeredCredential.counter,
        deviceName || null
      );

    logger.info(`Passkey registered for user ${userId}`);
    return result.lastInsertRowid as number;
  }

  /**
   * Generate WebAuthn authentication options
   */
  static async generatePasskeyAuthenticationOptions() {
    const options = await generateAuthenticationOptions({
      rpID: RP_ID,
      userVerification: 'preferred',
    });

    const challengeId = crypto.randomUUID();
    setChallenge(`auth_login_${challengeId}`, options.challenge);

    return { options, challengeId };
  }

  /**
   * Verify passkey authentication and create session
   */
  static async verifyPasskeyAuthentication(
    credential: AuthenticationResponseJSON,
    challengeId: string,
    req: Request
  ): Promise<{ token: string; user: any }> {
    const db = getDatabase();

    // Get stored challenge
    const expectedChallenge = popChallenge(`auth_login_${challengeId}`);
    if (!expectedChallenge) {
      throw new Error('Challenge not found or expired');
    }

    // Find passkey by credential ID (stored as base64url in database)
    const passkey = db
      .prepare('SELECT * FROM passkeys WHERE credential_id = ?')
      .get(credential.id) as any;

    if (!passkey) {
      throw new Error('Passkey not found');
    }

    // Verify authentication
    const verification = await verifyAuthenticationResponse({
      response: credential,
      expectedChallenge: expectedChallenge,
      expectedOrigin: ORIGIN,
      expectedRPID: RP_ID,
      credential: {
        id: passkey.credential_id, // Already base64url-encoded
        publicKey: Buffer.from(passkey.public_key, 'base64'),
        counter: passkey.counter,
      },
    });

    if (!verification.verified) {
      throw new Error('Authentication failed');
    }

    // Update counter
    db.prepare(
      `UPDATE passkeys SET counter = ?, last_used_at = datetime('now') WHERE id = ?`
    ).run(verification.authenticationInfo.newCounter, passkey.id);

    // Create session
    const token = await this.createSession(passkey.user_id, req);

    // Get user info
    const user = db.prepare('SELECT id, username FROM users WHERE id = ?').get(passkey.user_id) as { id: number; username: string } | undefined;
    if (!user) {
      throw new Error('User not found');
    }

    logger.info(`User ${user.username} authenticated via passkey`);

    return { token, user };
  }

  /**
   * Create session with IP binding
   */
  static async createSession(userId: number, req: Request): Promise<string> {
    const db = getDatabase();
    const ipAddress = getClientIP(req);
    const ipHash = hashIP(ipAddress);
    const rawUserAgentHeader = req.headers['user-agent'];
    const rawUserAgent = Array.isArray(rawUserAgentHeader)
      ? rawUserAgentHeader.join(', ')
      : rawUserAgentHeader || 'Unknown';
    const userAgent = rawUserAgent.slice(0, MAX_USER_AGENT_LENGTH);

    // Create session record
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

    const sessionResult = db
      .prepare(
        `INSERT INTO sessions (user_id, ip_address_hash, user_agent, expires_at, token_hash)
         VALUES (?, ?, ?, ?, '')`
      )
      .run(userId, ipHash, userAgent, expiresAt.toISOString());

    const sessionId = sessionResult.lastInsertRowid as number;

    // Get username
    const user = db.prepare('SELECT username FROM users WHERE id = ?').get(userId) as { username: string } | undefined;
    if (!user) {
      throw new Error('User not found');
    }

    // Generate JWT with session ID
    const token = jwt.sign(
      {
        userId,
        username: user.username,
        sessionId,
      },
      config.jwtSecret,
      { expiresIn: '7d' }
    );

    // Store token hash in session
    const tokenHash = hashToken(token);
    db.prepare('UPDATE sessions SET token_hash = ? WHERE id = ?').run(tokenHash, sessionId);

    logger.info(`Session created for user ${userId} (session ${sessionId})`);

    return token;
  }

  /**
   * Get user sessions
   */
  static getSessions(userId: number, currentSessionId: number) {
    const db = getDatabase();
    const sessions = db
      .prepare(
        `SELECT id, user_agent, last_activity, created_at 
         FROM sessions 
         WHERE user_id = ? AND expires_at > datetime('now')
         ORDER BY last_activity DESC`
      )
      .all(userId);

    return sessions.map((session: any) => ({
      id: session.id,
      device_info: session.user_agent || 'Unknown Device',
      last_activity: session.last_activity,
      created_at: session.created_at,
      current: session.id === currentSessionId,
    }));
  }

  /**
   * Revoke session
   */
  static revokeSession(userId: number, sessionId: number): boolean {
    const db = getDatabase();
    const result = db
      .prepare('DELETE FROM sessions WHERE id = ? AND user_id = ?')
      .run(sessionId, userId);
    return result.changes > 0;
  }

  /**
   * Revoke all other sessions except current
   */
  static revokeOtherSessions(userId: number, currentSessionId: number): number {
    const db = getDatabase();
    const result = db
      .prepare('DELETE FROM sessions WHERE user_id = ? AND id != ?')
      .run(userId, currentSessionId);
    return result.changes;
  }

  /**
   * Logout (revoke current session)
   */
  static logout(sessionId: number): void {
    const db = getDatabase();
    db.prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);
  }

  /**
   * Get passkeys for user
   */
  static getPasskeys(userId: number) {
    const db = getDatabase();
    return db
      .prepare(
        `SELECT id, device_name, created_at, last_used_at 
         FROM passkeys 
         WHERE user_id = ?
         ORDER BY created_at DESC`
      )
      .all(userId);
  }

  /**
   * Delete passkey
   */
  static deletePasskey(userId: number, passkeyId: number): boolean {
    const db = getDatabase();
    const passkey = db
      .prepare('SELECT id FROM passkeys WHERE id = ? AND user_id = ?')
      .get(passkeyId, userId) as { id: number } | undefined;

    if (!passkey) {
      return false;
    }

    const passkeyCount = db
      .prepare('SELECT COUNT(*) as count FROM passkeys WHERE user_id = ?')
      .get(userId) as { count: number };

    if (passkeyCount.count <= 1) {
      throw new Error('You must keep at least one passkey on your account');
    }

    const result = db
      .prepare('DELETE FROM passkeys WHERE id = ? AND user_id = ?')
      .run(passkeyId, userId);
    return result.changes > 0;
  }

  /**
   * Update email settings
   */
  static updateEmailSettings(userId: number, settings: any): void {
    const db = getDatabase();
    
    // Accept both camelCase and snake_case
    const smtpHost = settings.smtpHost ?? settings.smtp_host;
    const smtpPort = settings.smtpPort ?? settings.smtp_port;
    const smtpUser = settings.smtpUser ?? settings.smtp_user;
    const smtpPassword = settings.smtpPassword ?? settings.smtp_password;
    const smtpFrom = settings.emailFrom ?? settings.smtp_from;
    const emailEnabled = settings.emailEnabled ?? settings.email_notifications_enabled;
    
    db.prepare(
      `UPDATE settings 
       SET smtp_host = ?, smtp_port = ?, smtp_user = ?, 
           smtp_password = ?, smtp_from = ?, email_notifications_enabled = ?
       WHERE user_id = ?`
    ).run(
      smtpHost || null,
      smtpPort || null,
      smtpUser || null,
      encryptOptionalSecret(smtpPassword || null),
      smtpFrom || null,
      emailEnabled ? 1 : 0,
      userId
    );
  }
}
