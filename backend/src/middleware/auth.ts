import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { JWTPayload } from '@robodex/shared';
import { getDatabase } from '../models/database';
import config from '../config';
import { getClientIP, getValidIPHashes, hashIP, hashToken } from '../utils/ip';
import logger from '../utils/logger';

function extractBearerToken(authorization?: string): string | undefined {
  if (!authorization) {
    return undefined;
  }

  const match = authorization.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || undefined;
}

function timingSafeEqualHex(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left, 'utf8');
  const rightBuffer = Buffer.from(right, 'utf8');

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: number;
        username: string;
        sessionId: number;
      };
    }
  }
}

/**
 * Ensures a dev user exists for AUTH_BYPASS mode.
 * Creates a user, settings row, and dummy passkey if missing.
 * Returns the user id.
 */
function ensureDevUser(): number {
  const db = getDatabase();
  let user = db.prepare('SELECT id FROM users LIMIT 1').get() as { id: number } | undefined;

  if (!user) {
    const result = db.prepare(
      `INSERT INTO users (username, recovery_phrase_hash) VALUES ('user', '')`
    ).run();
    const userId = result.lastInsertRowid as number;

    db.prepare(`INSERT OR IGNORE INTO settings (user_id) VALUES (?)`).run(userId);

    user = { id: userId };
    logger.info('AUTH_BYPASS: created dev user (id=%d)', userId);
  }

  // Ensure a dummy passkey exists so setup is considered complete
  const passkey = db.prepare('SELECT id FROM passkeys WHERE user_id = ? LIMIT 1').get(user.id);
  if (!passkey) {
    db.prepare(
      `INSERT INTO passkeys (user_id, credential_id, public_key, counter, device_name)
       VALUES (?, 'dev-bypass-credential', 'dev-bypass-key', 0, 'Auth Bypass')`
    ).run(user.id);
    logger.info('AUTH_BYPASS: created dummy passkey for dev user');
  }

  return user.id;
}

let _devUserId: number | null = null;

/**
 * Reset cached dev user ID. Used by test harness to ensure
 * a fresh dev user is created for each test database.
 */
export function _resetDevUser(): void {
  _devUserId = null;
}

export async function authenticateRequest(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  // --- AUTH_BYPASS: skip all authentication ---
  if (config.authBypass) {
    if (_devUserId === null) {
      _devUserId = ensureDevUser();
    }
    req.user = {
      userId: _devUserId,
      username: 'user',
      sessionId: 0,
    };
    next();
    return;
  }

  try {
    // Extract token from cookie or Authorization header
    const token = req.cookies?.token || extractBearerToken(req.headers.authorization);

    if (!token) {
      res.status(401).json({
        error: 'Authentication required',
        code: 'NO_TOKEN',
      });
      return;
    }

    // Verify JWT signature and expiration
    let payload: JWTPayload;
    try {
      payload = jwt.verify(token, config.jwtSecret) as JWTPayload;
    } catch (error: any) {
      if (error.name === 'TokenExpiredError') {
        res.status(401).json({
          error: 'Token expired',
          code: 'TOKEN_EXPIRED',
        });
        return;
      }
      res.status(401).json({
        error: 'Invalid token',
        code: 'INVALID_TOKEN',
      });
      return;
    }

    // Get session from database
    const db = getDatabase();
    const tokenHash = hashToken(token);
    const session = db
      .prepare(
        `SELECT * FROM sessions 
         WHERE id = ? AND token_hash = ? AND expires_at > datetime('now')`
      )
      .get(payload.sessionId, tokenHash) as { id: number; ip_address_hash: string } | undefined;

    if (!session) {
      res.status(401).json({
        error: 'Session expired or invalid',
        code: 'INVALID_SESSION',
      });
      return;
    }

    // Validate IP address
    const currentIP = getClientIP(req);
    const currentIPHashes = getValidIPHashes(currentIP);

    if (!currentIPHashes.some((candidate) => timingSafeEqualHex(candidate, session.ip_address_hash))) {
      // IP changed - invalidate session and require re-authentication
      db.prepare('DELETE FROM sessions WHERE id = ?').run(session.id);

      logger.warn(
        `IP change detected for user ${payload.userId}, session ${session.id} invalidated`
      );

      res.status(401).json({
        error: 'IP address changed. Please log in again for security.',
        code: 'IP_CHANGED',
        reason:
          'Your IP address has changed since you last logged in. This is a security measure to protect your account.',
      });
      return;
    }

    // Update last activity
    db.prepare(
      `UPDATE sessions SET last_activity = datetime('now') WHERE id = ?`
    ).run(session.id);

    // Attach user info to request
    req.user = {
      userId: payload.userId,
      username: payload.username,
      sessionId: payload.sessionId,
    };

    next();
  } catch (error) {
    logger.error('Authentication error:', error);
    res.status(500).json({
      error: 'Internal server error during authentication',
      code: 'AUTH_ERROR',
    });
  }
}
