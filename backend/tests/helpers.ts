import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import path from 'path';
import fs from 'fs';
import os from 'os';
import request from 'supertest';
import type { Express } from 'express';

import config from '../src/config';
import { _resetDevUser } from '../src/middleware/auth';
import { initDatabase, closeDatabase } from '../src/models/database';
import { runMigrations } from '../src/migrations/migrate';
import { errorHandler, notFoundHandler } from '../src/middleware/errors';
import authRoutes from '../src/routes/auth.routes';
import contactRoutes from '../src/routes/contact.routes';
import {
  tagRoutes,
  attributeRoutes,
  noteRoutes,
  contactRelationRoutes,
  photoRoutes,
  eventRoutes,
  dashboardRoutes,
  networkRoutes,
  recycleBinRoutes,
  insightRoutes,
} from '../src/routes/feature.routes';
import { backupRoutes, settingsRoutes } from '../src/routes/admin.routes';

/**
 * Test environment context returned by createTestApp().
 * Holds the Express app, temp DB path, and cleanup function.
 */
export interface TestContext {
  app: Express;
  dbPath: string;
  cleanup: () => void;
}

interface TestAppOptions {
  authBypass?: boolean;
  trustProxy?: boolean;
}

/**
 * Create a fully configured Express app backed by a temporary SQLite database.
 * Mirrors the production setup in src/index.ts but without listen() or cron jobs.
 */
export function createTestApp(options: TestAppOptions = {}): TestContext {
  // Close any existing DB connection from a previous test suite
  closeDatabase();

  // Create a unique temp DB file for this test suite
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'robodex-test-'));
  const dbPath = path.join(tmpDir, 'test.db');

  // Mutate the already-imported config singleton to point at the temp DB.
  config.databasePath = dbPath;
  config.authBypass = options.authBypass ?? process.env.AUTH_BYPASS === 'true';
  config.jwtSecret = process.env.JWT_SECRET || 'test-secret-key-for-automated-testing';
  config.nodeEnv = 'test';
  config.trustProxy = options.trustProxy ?? process.env.TRUST_PROXY === 'true';
  config.demoMode = false;
  config.whereMyMvpsBaseUrl = 'https://wheremymvps.at/api/v1';
  config.whereMyMvpsDemoToken = undefined;
  config.secretEncryptionKey = process.env.SECRET_ENCRYPTION_KEY || 'test-secret-encryption-key-for-automated-testing';

  // Reset the auth middleware's cached dev user ID so it creates a fresh one
  // for each test suite's new database
  _resetDevUser();

  // Initialize DB and run migrations
  initDatabase();
  runMigrations();

  // Build Express app (same as index.ts minus listen/cron)
  const app = express();

  if (config.trustProxy) {
    app.set('trust proxy', 1);
  }

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors({ origin: '*', credentials: true }));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  app.use(cookieParser());
  app.use(compression());

  // Health check
  const healthHandler = (_req: express.Request, res: express.Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  };
  app.get('/health', healthHandler);
  app.get('/api/health', healthHandler);

  // API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/contacts', contactRoutes);
  app.use('/api/contacts', noteRoutes);
  app.use('/api/contacts', contactRelationRoutes);
  app.use('/api/contacts', photoRoutes);
  app.use('/api/tags', tagRoutes);
  app.use('/api/attributes', attributeRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/network', networkRoutes);
  app.use('/api/recycle-bin', recycleBinRoutes);
  app.use('/api/insights', insightRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/backups', backupRoutes);

  // Serve uploaded photos (use temp dir for tests)
  const uploadsDir = path.join(tmpDir, 'uploads', 'photos');
  fs.mkdirSync(uploadsDir, { recursive: true });
  app.use('/api/photos', express.static(uploadsDir));

  // Error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  const cleanup = () => {
    closeDatabase();
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  };

  return { app, dbPath, cleanup };
}

// ---------------------------------------------------------------------------
// Factory helpers -- create test data via API calls
// ---------------------------------------------------------------------------

export async function createContact(
  app: Express,
  overrides: Record<string, unknown> = {},
) {
  const defaults = {
    firstname: 'Test',
    lastname: 'Contact',
    email: 'test@example.com',
  };
  const res = await request(app)
    .post('/api/contacts')
    .send({ ...defaults, ...overrides })
    .expect(201);
  return res.body.contact;
}

export async function createTag(
  app: Express,
  overrides: Record<string, unknown> = {},
) {
  const defaults = { name: `Tag-${Date.now()}` };
  const res = await request(app)
    .post('/api/tags')
    .send({ ...defaults, ...overrides })
    .expect(201);
  return res.body;
}

export async function createAttribute(
  app: Express,
  overrides: Record<string, unknown> = {},
) {
  const defaults = { name: `Attr-${Date.now()}` };
  const res = await request(app)
    .post('/api/attributes')
    .send({ ...defaults, ...overrides })
    .expect(201);
  return res.body;
}

export async function createEvent(
  app: Express,
  overrides: Record<string, unknown> = {},
) {
  const defaults = { name: `Event-${Date.now()}` };
  const res = await request(app)
    .post('/api/events')
    .send({ ...defaults, ...overrides })
    .expect(201);
  return res.body;
}

export async function createNote(
  app: Express,
  contactId: number,
  overrides: Record<string, unknown> = {},
) {
  const defaults = { content: 'Test note content' };
  const res = await request(app)
    .post(`/api/contacts/${contactId}/notes`)
    .send({ ...defaults, ...overrides })
    .expect(201);
  return res.body;
}
