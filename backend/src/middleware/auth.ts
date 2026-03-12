import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { JWTPayload } from '@robodex/shared';
import { getDatabase } from '../models/database';
import config from '../config';
import { getClientIP, hashIP, hashToken } from '../utils/ip';
import logger from '../utils/logger';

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

export async function authenticateRequest(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Extract token from cookie or Authorization header
    const token = req.cookies?.token || req.headers.authorization?.replace('Bearer ', '');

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
      .get(payload.sessionId, tokenHash);

    if (!session) {
      res.status(401).json({
        error: 'Session expired or invalid',
        code: 'INVALID_SESSION',
      });
      return;
    }

    // Validate IP address
    const currentIP = getClientIP(req);
    const currentIPHash = hashIP(currentIP);

    if (currentIPHash !== session.ip_address_hash) {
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
