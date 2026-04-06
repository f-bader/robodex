import rateLimit from 'express-rate-limit';
import logger from '../utils/logger';

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // 30 requests per window
  message: 'Too many authentication attempts, please try again later',
  handler: (req, res, _next, options) => {
    logger.warn(
      `Rate limit exceeded: ${req.method} ${req.originalUrl} from ${req.ip} -- blocked (limit: ${options.max}/15min)`
    );
    res.status(429).json({ error: options.message });
  },
});
