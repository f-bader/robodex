import cron from 'node-cron';
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import config from '../config';
import logger from '../utils/logger';
import { getDatabase } from '../models/database';
import { RecycleBinService } from './feature.service';
import nodemailer from 'nodemailer';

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

    logger.info('Cron jobs initialized');
  }

  /**
   * Perform automated backup
   */
  static performBackup() {
    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupDir = path.join(__dirname, '../../../backups');
      const backupName = `robodex-backup-${timestamp}`;
      const backupPath = path.join(backupDir, backupName);

      // Ensure backup directory exists
      if (!fs.existsSync(backupDir)) {
        fs.mkdirSync(backupDir, { recursive: true });
      }

      // Create temporary backup directory
      fs.mkdirSync(backupPath, { recursive: true });

      // Copy database
      const dbPath = config.databasePath;
      const dbBackupPath = path.join(backupPath, 'robodex.db');
      fs.copyFileSync(dbPath, dbBackupPath);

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
      const db = getDatabase();
      db.prepare('INSERT INTO backups (filename, size_bytes) VALUES (?, ?)').run(
        process.platform === 'win32' ? backupName : `${backupName}.tar.gz`,
        stats.size
      );

      // Clean old backups (keep last 7)
      const backups = fs
        .readdirSync(backupDir)
        .filter((f) => f.startsWith('robodex-backup-'))
        .sort()
        .reverse();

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
          auth: {
            user: config.smtp.user,
            pass: config.smtp.password,
          },
        });

        let emailBody = '<h2>Robodex Daily Digest</h2>';

        if (reminders.length > 0) {
          emailBody += '<h3>Contacts to Reconnect With:</h3><ul>';
          (reminders as any[]).forEach((contact) => {
            emailBody += `<li><strong>${contact.firstname} ${contact.lastname || ''}</strong> - ${contact.overdue_days} days overdue</li>`;
          });
          emailBody += '</ul>';
        }

        if ((birthdays as any[]).length > 0) {
          emailBody += '<h3>Upcoming Birthdays:</h3><ul>';
          (birthdays as any[]).forEach((contact) => {
            emailBody += `<li><strong>${contact.firstname} ${contact.lastname || ''}</strong> - ${contact.birthday}</li>`;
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
  /**
   * List available backups
   */
  static getBackups() {
    const db = getDatabase();
    return db.prepare('SELECT * FROM backups ORDER BY created_at DESC').all();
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

    const backupPath = path.join(__dirname, '../../../backups', backup.filename);
    return fs.existsSync(backupPath) ? backupPath : null;
  }
}
