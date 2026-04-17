import { Request } from 'express';
import crypto from 'crypto';
import config from '../config';

/**
 * Extract client IP address from request
 * Delegates proxy handling to Express trust proxy.
 */
export function getClientIP(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

/**
 * Hash IP address with HMAC-SHA256 using a dedicated key.
 */
export function hashIP(ip: string, key = config.ipHashHmacKey): string {
  return crypto.createHmac('sha256', key).update(ip).digest('hex');
}

export function getValidIPHashes(ip: string): string[] {
  const hashes = [hashIP(ip, config.ipHashHmacKey)];

  if (config.ipHashHmacKey !== config.jwtSecret) {
    hashes.push(hashIP(ip, config.jwtSecret));
  }

  return hashes;
}

/**
 * Hash token with SHA256
 * Used for secure token storage
 */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}
