import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import path from 'path';
import fs from 'fs';
import config from './config';
import logger from './utils/logger';
import { initDatabase } from './models/database';
import { runMigrations } from './migrations/migrate';
import { errorHandler, notFoundHandler } from './middleware/errors';
import { authenticateRequest } from './middleware/auth';
import { CronService } from './services/cron.service';
import { bootstrapDemo } from './scripts/demo-bootstrap';
import authRoutes from './routes/auth.routes';
import contactRoutes from './routes/contact.routes';
import { tagRoutes, attributeRoutes, noteRoutes, contactRelationRoutes, photoRoutes, eventRoutes, dashboardRoutes, networkRoutes, recycleBinRoutes, insightRoutes } from './routes/feature.routes';
import { backupRoutes, settingsRoutes } from './routes/admin.routes';

const app = express();

// Trust proxy if configured
if (config.trustProxy) {
  app.set('trust proxy', 1);
}

// Security middleware
const isProduction = config.nodeEnv === 'production';
app.use(helmet({
  contentSecurityPolicy: isProduction ? {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'sha256-U/qxwrfslIGhXNvuQ6R7hA20jSlV6uSEC/5CITVqI7M='"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "blob:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
    },
  } : false,
  hsts: isProduction ? {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  } : false,
}));

// CORS
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// Compression
app.use(compression());

// Health check endpoint
const healthHandler = (req: express.Request, res: express.Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    demo_mode: config.demoMode,
  });
};

app.get('/health', healthHandler);
app.get('/api/health', healthHandler);

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/contacts', contactRoutes);
app.use('/api/contacts', noteRoutes); // Nested notes routes
app.use('/api/contacts', contactRelationRoutes); // Tag/attribute management
app.use('/api/contacts', photoRoutes); // Photo upload
app.use('/api/tags', tagRoutes);
app.use('/api/attributes', attributeRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/network', networkRoutes);
app.use('/api/recycle-bin', recycleBinRoutes);
app.use('/api/insights', insightRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/backups', backupRoutes);

// Serve uploaded photos through authenticated handler
const PHOTOS_DIR = path.resolve(__dirname, '../../uploads/photos');
app.get('/api/photos/:filename', authenticateRequest, (req, res) => {
  const { filename } = req.params;
  if (typeof filename !== 'string') {
    return res.status(400).json({ error: 'Invalid filename' });
  }
  // Only allow safe filenames (alphanumeric, underscores, hyphens, dots)
  if (!/^[\w.-]+$/.test(filename)) {
    return res.status(400).json({ error: 'Invalid filename' });
  }
  const filePath = path.join(PHOTOS_DIR, filename);
  // Verify resolved path stays within PHOTOS_DIR
  if (!filePath.startsWith(PHOTOS_DIR + path.sep)) {
    return res.status(400).json({ error: 'Invalid filename' });
  }
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Photo not found' });
  }
  res.sendFile(filePath);
});

// Serve frontend in production
if (config.nodeEnv === 'production') {
  app.use(express.static(path.join(__dirname, '../public')));
  app.get('{*path}', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
  });
}

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

// Initialize database and start server
async function startServer() {
  try {
    logger.info('Initializing database...');
    initDatabase();
    
    logger.info('Running migrations...');
    runMigrations();

    if (config.demoMode) {
      logger.info('Demo mode enabled -- bootstrapping demo data...');
      await bootstrapDemo();
      logger.info(
        `WhereMyMVPs demo config: token_present=${Boolean(config.whereMyMvpsDemoToken)}, base_url=${config.whereMyMvpsBaseUrl}`,
      );
    }
    
    logger.info('Initializing cron jobs...');
    CronService.initCronJobs();

    if (config.authBypass) {
      logger.warn('AUTH_BYPASS is enabled -- all endpoints accessible without authentication');
    }

    if (config.demoMode) {
      logger.info('Demo mode is active -- all LLM/AI calls return simulated responses');
      logger.warn('DEMO_MODE implies AUTH_BYPASS -- the instance is intentionally unsecured for demos');
    }
    
    app.listen(config.port, () => {
      logger.info(`Robodex server running on port ${config.port}`);
      logger.info(`   Environment: ${config.nodeEnv}`);
      logger.info(`   Database: ${config.databasePath}`);
      if (config.demoMode) {
        logger.info(`   Mode: DEMO (AI responses are simulated)`);
      }
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM signal received: closing HTTP server');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT signal received: closing HTTP server');
  process.exit(0);
});

// Start the server
startServer();

export default app;
