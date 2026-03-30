import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'path';
import config from './config';
import logger from './utils/logger';
import { initDatabase } from './models/database';
import { runMigrations } from './migrations/migrate';
import { errorHandler, notFoundHandler } from './middleware/errors';
import { CronService } from './services/cron.service';
import authRoutes from './routes/auth.routes';
import contactRoutes from './routes/contact.routes';
import { tagRoutes, attributeRoutes, noteRoutes, contactRelationRoutes, photoRoutes, eventRoutes, dashboardRoutes, recycleBinRoutes } from './routes/feature.routes';
import { backupRoutes, settingsRoutes } from './routes/admin.routes';

const app = express();

// Trust proxy if configured
if (config.trustProxy) {
  app.set('trust proxy', 1);
}

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false, // Disable for development, configure for production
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

// Rate limiting for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // 20 requests per window
  message: 'Too many authentication attempts, please try again later',
});

app.use('/api/auth', authLimiter);

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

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
app.use('/api/recycle-bin', recycleBinRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/backups', backupRoutes);

// Serve uploaded photos
app.use('/api/photos', express.static(path.join(__dirname, '../../uploads/photos')));

// Serve frontend in production
if (config.nodeEnv === 'production') {
  app.use(express.static(path.join(__dirname, '../public')));
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
  });
}

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

// Initialize database and start server
function startServer() {
  try {
    logger.info('Initializing database...');
    initDatabase();
    
    logger.info('Running migrations...');
    runMigrations();
    
    logger.info('Initializing cron jobs...');
    CronService.initCronJobs();

    if (config.authBypass) {
      logger.warn('AUTH_BYPASS is enabled -- all endpoints accessible without authentication');
    }
    
    app.listen(config.port, () => {
      logger.info(`🚀 Robodex server running on port ${config.port}`);
      logger.info(`   Environment: ${config.nodeEnv}`);
      logger.info(`   Database: ${config.databasePath}`);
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
