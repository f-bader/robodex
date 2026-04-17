import type { Request } from 'express';
import rateLimit from 'express-rate-limit';
import { getClientIP } from '../utils/ip';
import logger from '../utils/logger';

function authAwareKey(req: Request): string {
  if (req.user?.userId) {
    return `user:${req.user.userId}`;
  }

  return `ip:${getClientIP(req)}`;
}

export function authRateLimitKey(req: Request): string {
  return `ip:${getClientIP(req)}`;
}

function createLimiter(
  windowMs: number,
  max: number,
  message: string,
  keyGenerator: (req: Request) => string = authAwareKey,
) {
  return rateLimit({
    windowMs,
    max,
    message,
    keyGenerator,
    handler: (req, res, _next, options) => {
      logger.warn(
        `Rate limit exceeded: ${req.method} ${req.originalUrl} from ${keyGenerator(req)} -- blocked (limit: ${options.max}/${windowMs}ms)`
      );
      res.status(429).json({ error: options.message });
    },
  });
}

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // 30 requests per window
  message: 'Too many authentication attempts, please try again later',
  keyGenerator: authRateLimitKey,
  handler: (req, res, _next, options) => {
    logger.warn(
      `Rate limit exceeded: ${req.method} ${req.originalUrl} from ${authRateLimitKey(req)} -- blocked (limit: ${options.max}/15min)`
    );
    res.status(429).json({ error: options.message });
  },
});

export const aiLimiter = createLimiter(
  15 * 60 * 1000,
  60,
  'Too many AI requests, please try again later',
);

export const importLimiter = createLimiter(
  15 * 60 * 1000,
  25,
  'Too many import requests, please try again later',
);

export const photoUploadLimiter = createLimiter(
  15 * 60 * 1000,
  50,
  'Too many photo upload requests, please try again later',
);

export const backupCreateLimiter = createLimiter(
  60 * 60 * 1000,
  15,
  'Too many backup creation requests, please try again later',
);

export const backupUploadLimiter = createLimiter(
  60 * 60 * 1000,
  10,
  'Too many backup upload requests, please try again later',
);
