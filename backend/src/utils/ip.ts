import { Request } from 'express';
import crypto from 'crypto';
import config from '../config';

/**
 * Extract client IP address from request
 * Handles proxies and load balancers
 */
export function getClientIP(req: Request): string {
  // Check X-Forwarded-For header (proxy/load balancer)
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    const ips = (forwarded as string).split(',').map(ip => ip.trim());
    return ips[0];
  }

  // Check X-Real-IP header
  const realIP = req.headers['x-real-ip'];
  if (realIP) {
    return realIP as string;
  }

  // Fallback to connection remote address
  return req.ip || req.socket.remoteAddress || 'unknown';
}

/**
 * Hash IP address with HMAC-SHA256 using jwtSecret as key.
 * Salted to prevent rainbow table attacks on IP space.
 * Note: Changing the secret invalidates existing session IP hashes.
 */
export function hashIP(ip: string): string {
  return crypto.createHmac('sha256', config.jwtSecret).update(ip).digest('hex');
}

/**
 * Hash token with SHA256
 * Used for secure token storage
 */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}
