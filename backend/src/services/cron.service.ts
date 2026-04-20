import cron from 'node-cron';
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import * as tar from 'tar';
import config from '../config';
import logger from '../utils/logger';
import { getDatabase, closeDatabase, resetDatabase } from '../models/database';
import { RecycleBinService } from './feature.service';
import { InsightService } from './insight.service';
import { runMigrations } from '../migrations/migrate';
import nodemailer from 'nodemailer';

const SQLITE_MAGIC_HEADER = Buffer.from('SQLite format 3\0', 'utf8');
const GZIP_MAGIC_HEADER = Buffer.from([0x1f, 0x8b]);
const BACKUP_NAME_PREFIX = 'robodex-backup';
const AUTO_BACKUP_NAME_PREFIX = 'robodex-autobackup';
const SAFE_ARCHIVE_ENTRY_TYPES = new Set([
  'Directory',
  'ExtendedHeader',
  'File',
  'GlobalExtendedHeader',
  'NextFileHasLongPath',
  'OldExtendedHeader',
  'OldFile',
  'OldGnuLongPath',
]);

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isManagedBackupName(filename: string): boolean {
  return (
    filename.startsWith(`${BACKUP_NAME_PREFIX}-`) ||
    filename.startsWith(`${AUTO_BACKUP_NAME_PREFIX}-`)
  );
}

export class CronService {
  /**
   * Initialize all cron jobs
   */
  static initCronJobs() {
    // Daily backup at 3 AM
    cron.schedule('0 3 * * *', () => {
      logger.info('Starting automated backup...');
      this.performBackup();
    });

    // Recycle bin cleanup at 2 AM
    cron.schedule('0 2 * * *', () => {
      logger.info('Starting recycle bin cleanup...');
      const deleted = RecycleBinService.cleanupOldContacts();
      logger.info(`Recycle bin cleanup complete. Deleted ${deleted} contacts.`);
    });

    // Session cleanup at 4 AM
    cron.schedule('0 4 * * *', () => {
      logger.info('Starting session cleanup...');
      const deleted = this.cleanupExpiredSessions();
      logger.info(`Session cleanup complete. Deleted ${deleted} sessions.`);
    });

    // Email notifications at 8 AM (if enabled)
    if (config.smtp && config.emailNotificationsEnabled) {
      cron.schedule('0 8 * * *', () => {
        logger.info('Starting email notifications...');
        this.sendEmailNotifications();
      });
    }

    // Monthly insight summaries at 1 AM on the 1st of each month
    cron.schedule('0 1 1 * *', async () => {
      logger.info('Starting monthly insight summary generation...');
      try {
        const db = getDatabase();
        const users = db.prepare(
          `SELECT DISTINCT s.user_id FROM settings s
           WHERE s.llm_provider IS NOT NULL AND s.llm_provider != ''`
        ).all() as { user_id: number }[];

        for (const { user_id } of users) {
          try {
            await InsightService.generateAllSummaries(user_id);
            logger.info(`Insight summaries generated for user ${user_id}`);
          } catch (err) {
            logger.error(`Failed to generate insight summaries for user ${user_id}:`, err);
          }
        }

        logger.info('Monthly insight summary generation complete.');
      } catch (error) {
        logger.error('Monthly insight summary generation failed:', error);
      }
    });

    logger.info('Cron jobs initialized');
  }

  /**
   * Perform automated backup
   */
  static performBackup(namePrefix: string = BACKUP_NAME_PREFIX) {
    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupDir = path.join(__dirname, '../../../backups');
      const backupName = `${namePrefix}-${timestamp}`;
      const backupPath = path.join(backupDir, backupName);

      // Ensure backup directory exists
      if (!fs.existsSync(backupDir)) {
        fs.mkdirSync(backupDir, { recursive: true });
      }

      // Create temporary backup directory
      fs.mkdirSync(backupPath, { recursive: true });

      // Copy database using SQLite's VACUUM INTO for a consistent copy.
      // This creates a clean, non-WAL copy of the database that includes
      // all committed data, avoiding issues with WAL mode file copies.
      const dbPath = config.databasePath;
      const dbBackupPath = path.join(backupPath, 'robodex.db');

      const db = getDatabase();
      db.exec(`VACUUM INTO '${dbBackupPath.replace(/'/g, "''")}'`);

      // Copy photos directory
      const photosDir = path.join(__dirname, '../../../uploads/photos');
      if (fs.existsSync(photosDir)) {
        const photosBackupDir = path.join(backupPath, 'photos');
        fs.mkdirSync(photosBackupDir, { recursive: true });
        fs.cpSync(photosDir, photosBackupDir, { recursive: true });
      }

      // Create tarball
      const tarPath = `${backupPath}.tar.gz`;
      if (process.platform === 'win32') {
        // Windows: Use a different approach or skip compression
        logger.warn('Tar compression not available on Windows, keeping uncompressed backup');
      } else {
        execFileSync('tar', ['-czf', tarPath, '-C', backupDir, backupName]);
        fs.rmSync(backupPath, { recursive: true, force: true });
      }

      // Get file size
      const stats = fs.statSync(process.platform === 'win32' ? backupPath : tarPath);

      // Save backup metadata
      db.prepare('INSERT INTO backups (filename, size_bytes) VALUES (?, ?)').run(
        process.platform === 'win32' ? backupName : `${backupName}.tar.gz`,
        stats.size
      );

      // Clean old backups (keep last 7)
      const backups = fs
        .readdirSync(backupDir)
        .filter((f) => isManagedBackupName(f))
        .sort(
          (a, b) =>
            fs.statSync(path.join(backupDir, b)).mtimeMs - fs.statSync(path.join(backupDir, a)).mtimeMs
        );

      backups.slice(7).forEach((oldBackup) => {
        const oldPath = path.join(backupDir, oldBackup);
        if (fs.existsSync(oldPath)) {
          if (fs.lstatSync(oldPath).isDirectory()) {
            fs.rmSync(oldPath, { recursive: true, force: true });
          } else {
            fs.unlinkSync(oldPath);
          }
        }
      });

      logger.info(`Backup completed successfully: ${backupName}`);
    } catch (error) {
      logger.error('Backup failed:', error);
    }
  }

  /**
   * Clean up expired sessions
   */
  static cleanupExpiredSessions(): number {
    try {
      const db = getDatabase();
      const result = db.prepare("DELETE FROM sessions WHERE expires_at < datetime('now')").run();
      return result.changes;
    } catch (error) {
      logger.error('Session cleanup failed:', error);
      return 0;
    }
  }

  /**
   * Send email notifications
   */
  static async sendEmailNotifications() {
    try {
      if (!config.smtp) {
        logger.warn('SMTP not configured, skipping email notifications');
        return;
      }

      const db = getDatabase();
      const users = db.prepare('SELECT * FROM users').all();

      for (const user of users as any[]) {
        const settings = db.prepare('SELECT * FROM settings WHERE user_id = ?').get(user.id) as any;

        if (!settings || !settings.email_notifications_enabled) {
          continue;
        }

        // Get reconnect reminders
        const reminders = db
          .prepare(
            `SELECT c.*, 
                    CAST(julianday('now') - julianday(c.last_contact) - c.contact_frequency AS INTEGER) as overdue_days
             FROM contacts c
             WHERE c.user_id = ?
               AND c.deleted_at IS NULL
               AND c.last_contact IS NOT NULL
               AND c.contact_frequency IS NOT NULL
               AND julianday('now') - julianday(c.last_contact) >= c.contact_frequency
             ORDER BY overdue_days DESC
             LIMIT 5`
          )
          .all(user.id);

        // Get upcoming birthdays
        const birthdays = db
          .prepare(
            `SELECT * FROM contacts 
             WHERE user_id = ? AND deleted_at IS NULL AND birthday IS NOT NULL
             LIMIT 5`
          )
          .all(user.id);

        if (reminders.length === 0 && (birthdays as any[]).length === 0) {
          continue; // No notifications to send
        }

        // Create email
        const transporter = nodemailer.createTransport({
          host: config.smtp.host,
          port: config.smtp.port,
          secure: config.smtp.port === 465,
          requireTLS: true,
          tls: {
            minVersion: 'TLSv1.2',
          },
          auth: {
            user: config.smtp.user,
            pass: config.smtp.password,
          },
        });

        let emailBody = '<h2>Robodex Daily Digest</h2>';

        if (reminders.length > 0) {
          emailBody += '<h3>Contacts to Reconnect With:</h3><ul>';
          (reminders as any[]).forEach((contact) => {
            const fullName = escapeHtml(`${contact.firstname} ${contact.lastname || ''}`.trim());
            emailBody += `<li><strong>${fullName}</strong> - ${contact.overdue_days} days overdue</li>`;
          });
          emailBody += '</ul>';
        }

        if ((birthdays as any[]).length > 0) {
          emailBody += '<h3>Upcoming Birthdays:</h3><ul>';
          (birthdays as any[]).forEach((contact) => {
            const fullName = escapeHtml(`${contact.firstname} ${contact.lastname || ''}`.trim());
            emailBody += `<li><strong>${fullName}</strong> - ${contact.birthday}</li>`;
          });
          emailBody += '</ul>';
        }

        await transporter.sendMail({
          from: config.smtp.from,
          to: settings.smtp_user || config.smtp.user,
          subject: 'Robodex Daily Digest',
          html: emailBody,
        });

        logger.info(`Email notification sent to user ${user.id}`);
      }
    } catch (error) {
      logger.error('Email notifications failed:', error);
    }
  }
}

export class BackupService {
  private static getBackupDir(): string {
    return path.join(__dirname, '../../../backups');
  }

  private static assertSafeArchiveEntry(entryPath: string, entryType: string, linkPath?: string): void {
    const normalizedPath = entryPath.replace(/\\/g, '/');
    const normalizedLinkPath = linkPath?.replace(/\\/g, '/');

    if (path.posix.isAbsolute(normalizedPath) || /^[A-Za-z]:\//.test(normalizedPath)) {
      throw new Error('Backup archive contains an absolute path');
    }

    const relativePath = path.posix.normalize(normalizedPath);
    if (relativePath === '..' || relativePath.startsWith('../') || relativePath.split('/').includes('..')) {
      throw new Error('Backup archive contains path traversal');
    }

    if (!SAFE_ARCHIVE_ENTRY_TYPES.has(entryType)) {
      throw new Error('Backup archive contains unsupported entry types');
    }

    if (normalizedLinkPath) {
      throw new Error('Backup archive contains links');
    }
  }

  private static getTarFilter() {
    return (entryPath: string, entry: fs.Stats | { type?: string; linkpath?: string }): boolean => {
      if (!('type' in entry) || typeof entry.type !== 'string') {
        throw new Error('Backup archive entry metadata missing');
      }

      this.assertSafeArchiveEntry(entryPath, entry.type, entry.linkpath);
      return true;
    };
  }

  private static validateExtractedTree(rootPath: string): void {
    const rootRealPath = fs.realpathSync(rootPath);

    const walk = (currentPath: string) => {
      const stats = fs.lstatSync(currentPath);

      if (stats.isSymbolicLink()) {
        throw new Error('Backup archive contains symbolic links');
      }

      const currentRealPath = fs.realpathSync(currentPath);
      const relativePath = path.relative(rootRealPath, currentRealPath);
      if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
        throw new Error('Backup archive escaped the restore sandbox');
      }

      if (!stats.isDirectory()) {
        return;
      }

      for (const childName of fs.readdirSync(currentPath)) {
        walk(path.join(currentPath, childName));
      }
    };

    walk(rootPath);
  }

  private static validateGzipMagic(filePath: string): void {
    const file = fs.openSync(filePath, 'r');

    try {
      const header = Buffer.alloc(GZIP_MAGIC_HEADER.length);
      const bytesRead = fs.readSync(file, header, 0, header.length, 0);

      if (bytesRead !== GZIP_MAGIC_HEADER.length || !header.equals(GZIP_MAGIC_HEADER)) {
        throw new Error('Backup file is not a valid gzip archive');
      }
    } finally {
      fs.closeSync(file);
    }
  }

  private static validateArchive(filePath: string): void {
    this.validateGzipMagic(filePath);

    tar.t({
      file: filePath,
      strict: true,
      sync: true,
      onwarn: (_code, message) => {
        throw new Error(message);
      },
      filter: this.getTarFilter(),
    });
  }

  private static resolveExtractedBackupDir(tempDir: string): string {
    const directDbPath = path.join(tempDir, 'robodex.db');
    if (fs.existsSync(directDbPath)) {
      return tempDir;
    }

    const candidateDirs = fs.readdirSync(tempDir)
      .map((entry) => path.join(tempDir, entry))
      .filter((entryPath) => fs.lstatSync(entryPath).isDirectory())
      .filter((entryPath) => fs.existsSync(path.join(entryPath, 'robodex.db')));

    if (candidateDirs.length === 1) {
      return candidateDirs[0];
    }

    if (candidateDirs.length > 1) {
      throw new Error('Backup archive has multiple backup roots');
    }

    throw new Error('Backup does not contain a database file');
  }

  private static validateSqliteDatabaseFile(filePath: string): void {
    const stats = fs.lstatSync(filePath);
    if (!stats.isFile()) {
      throw new Error('Backup database must be a regular file');
    }

    const file = fs.openSync(filePath, 'r');

    try {
      const header = Buffer.alloc(SQLITE_MAGIC_HEADER.length);
      const bytesRead = fs.readSync(file, header, 0, header.length, 0);

      if (bytesRead !== SQLITE_MAGIC_HEADER.length || !header.equals(SQLITE_MAGIC_HEADER)) {
        throw new Error('Backup does not contain a valid SQLite database');
      }
    } finally {
      fs.closeSync(file);
    }
  }

  /**
   * List available backups
   */
  static getBackups() {
    const db = getDatabase();
    return db.prepare('SELECT * FROM backups ORDER BY id DESC').all();
  }

  /**
   * Create manual backup
   */
  static createBackup() {
    CronService.performBackup();
    return this.getBackups()[0]; // Return most recent
  }

  /**
   * Delete backup
   */
  static deleteBackup(backupId: number) {
    const db = getDatabase();
    const backup = db.prepare('SELECT * FROM backups WHERE id = ?').get(backupId) as any;

    if (!backup) return false;

    // Delete file
    const backupPath = path.join(__dirname, '../../../backups', backup.filename);
    if (fs.existsSync(backupPath)) {
      if (fs.lstatSync(backupPath).isDirectory()) {
        fs.rmSync(backupPath, { recursive: true, force: true });
      } else {
        fs.unlinkSync(backupPath);
      }
    }

    // Delete from database
    db.prepare('DELETE FROM backups WHERE id = ?').run(backupId);
    return true;
  }

  /**
   * Get backup file path
   */
  static getBackupPath(backupId: number): string | null {
    const db = getDatabase();
    const backup = db.prepare('SELECT * FROM backups WHERE id = ?').get(backupId) as any;

    if (!backup) return null;

    const backupPath = path.join(this.getBackupDir(), backup.filename);
    return fs.existsSync(backupPath) ? backupPath : null;
  }

  /**
   * Upload a backup file.
   * Validates the filename, moves it into the backups directory,
   * and inserts a metadata row.
   */
  static uploadBackup(filePath: string, originalName: string): { success: boolean; error?: string; backup?: any } {
    // Sanitise: only allow .tar.gz files
    if (!originalName.endsWith('.tar.gz')) {
      // Clean up the uploaded temp file
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      return { success: false, error: 'Only .tar.gz backup files are supported' };
    }

    // Validate filename characters (security: prevent path traversal)
    if (!/^[\w.-]+$/.test(originalName)) {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      return { success: false, error: 'Invalid filename' };
    }

    try {
      this.validateArchive(filePath);
    } catch (error) {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      logger.warn('Rejected invalid backup upload', {
        originalName,
        reason: error instanceof Error ? error.message : 'Unknown archive validation error',
      });
      return { success: false, error: 'Invalid backup archive' };
    }

    const backupDir = this.getBackupDir();
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir, { recursive: true });
    }

    // Avoid overwriting an existing file by appending a timestamp
    let destName = originalName;
    const destPath = path.join(backupDir, destName);
    if (fs.existsSync(destPath)) {
      const timestamp = Date.now();
      destName = originalName.replace('.tar.gz', `-${timestamp}.tar.gz`);
    }
    const finalPath = path.join(backupDir, destName);

    try {
      // Move the uploaded temp file into the backups directory
      fs.renameSync(filePath, finalPath);
    } catch {
      // rename may fail across filesystems; fall back to copy + delete
      fs.copyFileSync(filePath, finalPath);
      fs.unlinkSync(filePath);
    }

    const stats = fs.statSync(finalPath);
    const db = getDatabase();
    const result = db.prepare('INSERT INTO backups (filename, size_bytes) VALUES (?, ?)').run(
      destName,
      stats.size
    );

    const backup = db.prepare('SELECT * FROM backups WHERE id = ?').get(result.lastInsertRowid);
    return { success: true, backup };
  }

  /**
   * Reconcile the backups database table with files on disk.
   *
   * - Adds rows for backup files found on disk but missing from the DB.
   * - Removes rows whose files no longer exist on disk.
   */
  static reconcileBackups(): void {
    const backupDir = this.getBackupDir();
    if (!fs.existsSync(backupDir)) return;

    const db = getDatabase();

    // Files on disk
    const filesOnDisk = new Set(
      fs.readdirSync(backupDir).filter((f) => isManagedBackupName(f) || f.endsWith('.tar.gz'))
    );

    // Rows in DB
    const rows = db.prepare('SELECT id, filename FROM backups').all() as { id: number; filename: string }[];
    const filenamesInDb = new Set(rows.map((r) => r.filename));

    // Remove rows whose files are gone
    for (const row of rows) {
      if (!filesOnDisk.has(row.filename)) {
        db.prepare('DELETE FROM backups WHERE id = ?').run(row.id);
        logger.info('Reconcile: removed stale backup row for ' + row.filename);
      }
    }

    // Add rows for files not yet tracked
    for (const file of filesOnDisk) {
      if (!filenamesInDb.has(file)) {
        const filePath = path.join(backupDir, file);
        const stats = fs.statSync(filePath);
        db.prepare('INSERT INTO backups (filename, size_bytes) VALUES (?, ?)').run(file, stats.size);
        logger.info('Reconcile: added backup row for ' + file);
      }
    }
  }

  /**
   * Restore from a backup.
   *
   * 1. Extracts the .tar.gz archive to a temp directory.
   * 2. Validates the archive contains robodex.db.
   * 3. Creates a pre-restore backup so the user can undo.
   * 4. Closes the database connection.
   * 5. Replaces the database file and photos directory.
   * 6. Reopens the database and runs migrations.
   */
  static restoreBackup(backupId: number): { success: boolean; error?: string } {
    const db = getDatabase();
    const backup = db.prepare('SELECT * FROM backups WHERE id = ?').get(backupId) as any;

    if (!backup) {
      return { success: false, error: 'Backup not found' };
    }

    const backupDir = path.join(__dirname, '../../../backups');
    const backupFilePath = path.join(backupDir, backup.filename);

    if (!fs.existsSync(backupFilePath)) {
      return { success: false, error: 'Backup file not found on disk' };
    }

    // Validate filename to prevent path traversal
    if (!/^[\w.-]+$/.test(backup.filename)) {
      return { success: false, error: 'Invalid backup filename' };
    }

    const isArchive = backup.filename.endsWith('.tar.gz');
    const isDirectory = fs.existsSync(backupFilePath) && fs.lstatSync(backupFilePath).isDirectory();

    if (!isArchive && !isDirectory) {
      return { success: false, error: 'Unsupported backup format' };
    }

    // Extract the backup to a temp directory BEFORE creating the pre-restore
    // backup, because performBackup() prunes old backups (keeps last 7) and
    // may delete the very file we want to restore if it has an older timestamp.
    const tempDir = path.join(backupDir, `_restore_temp_${Date.now()}`);
    try {
      fs.mkdirSync(tempDir, { recursive: true });

      let extractedDir: string;

      if (isArchive) {
        // Extract into a temp directory after validating each entry stays within it.
        tar.x({
          file: backupFilePath,
          cwd: tempDir,
          strict: true,
          sync: true,
          preservePaths: false,
          onwarn: (_code, message) => {
            throw new Error(message);
          },
          filter: this.getTarFilter(),
        });

        this.validateExtractedTree(tempDir);
        extractedDir = this.resolveExtractedBackupDir(tempDir);
      } else {
        // Directory backup (Windows) -- copy the directory
        extractedDir = backupFilePath;
      }

      // Verify the backup contains a database file
      const restoredDbPath = path.join(extractedDir, 'robodex.db');
      if (!fs.existsSync(restoredDbPath)) {
        throw new Error('Backup does not contain a database file');
      }
      this.validateSqliteDatabaseFile(restoredDbPath);

      // Create a pre-restore backup automatically (after extraction so the
      // backup cleanup in performBackup cannot delete the file we need)
      try {
        CronService.performBackup(AUTO_BACKUP_NAME_PREFIX);
        logger.info('Pre-restore backup created');
      } catch (err) {
        logger.warn('Failed to create pre-restore backup, proceeding anyway:', err);
      }

      // Close the current database connection before replacing files
      closeDatabase();

      // Replace the database file
      const dbPath = config.databasePath;
      fs.copyFileSync(restoredDbPath, dbPath);

      // Remove WAL and SHM files if they exist (stale journal from old connection)
      const walPath = `${dbPath}-wal`;
      const shmPath = `${dbPath}-shm`;
      if (fs.existsSync(walPath)) fs.unlinkSync(walPath);
      if (fs.existsSync(shmPath)) fs.unlinkSync(shmPath);

      // Replace photos directory if backup contains one
      const restoredPhotosDir = path.join(extractedDir, 'photos');
      const photosDir = path.join(__dirname, '../../../uploads/photos');
      if (fs.existsSync(restoredPhotosDir)) {
        if (fs.existsSync(photosDir)) {
          fs.rmSync(photosDir, { recursive: true, force: true });
        }
        fs.mkdirSync(photosDir, { recursive: true });
        fs.cpSync(restoredPhotosDir, photosDir, { recursive: true });
      }

      // Reopen the database and run migrations
      resetDatabase();
      runMigrations();

      // Reconcile backups table with files on disk so the
      // restored DB reflects all available backup files
      this.reconcileBackups();

      logger.info(`Backup restored successfully from: ${backup.filename}`);
      return { success: true };
    } catch (err) {
      // Attempt to reopen the database even if restore failed
      try {
        resetDatabase();
        runMigrations();
      } catch (reopenErr) {
        logger.error('Failed to reopen database after restore failure:', reopenErr);
      }

      const message = err instanceof Error ? err.message : 'Unknown error during restore';
      logger.warn('Rejected backup restore', {
        backupId,
        filename: backup.filename,
        reason: message,
      });
      logger.error('Backup restore failed:', err);
      return { success: false, error: message };
    } finally {
      // Clean up temp directory
      if (fs.existsSync(tempDir)) {
        fs.rmSync(tempDir, { recursive: true, force: true });
      }
    }
  }
}
