import { Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import os from 'os';
import config from '../config';
import { BackupService } from '../services/cron.service';
import { WhereMyMvpsError, WhereMyMvpsService } from '../services/wheremymvps.service';
import { getDatabase } from '../models/database';
import { encryptOptionalSecret, MASKED_SECRET } from '../utils/secret-crypto';
import { validateLLMBaseUrl } from '../utils/llm-url';
import { parseId } from '../utils/validation';
import logger from '../utils/logger';

// Multer configured to write uploaded backups to the OS temp directory.
// BackupService.uploadBackup() moves them to the final backups/ location.
const backupUpload = multer({
  dest: os.tmpdir(),
  limits: { fileSize: 500 * 1024 * 1024 }, // 500 MB
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    // Accept .gz (the final extension of .tar.gz)
    if (ext === '.gz' && file.originalname.endsWith('.tar.gz')) {
      cb(null, true);
    } else {
      cb(new Error('Only .tar.gz backup files are supported'));
    }
  },
});

export class BackupController {
  static async getBackups(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const backups = BackupService.getBackups();
      res.json(backups);
    } catch (error) {
      logger.error('Get backups error:', error);
      res.status(500).json({ error: 'Failed to get backups' });
    }
  }

  static async createBackup(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const backup = BackupService.createBackup();
      res.json(backup);
    } catch (error) {
      logger.error('Create backup error:', error);
      res.status(500).json({ error: 'Failed to create backup' });
    }
  }

  static async downloadBackup(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const backupId = parseId(req.params.id);
      if (!backupId) return res.status(400).json({ error: 'Invalid backup ID' });
      const backupPath = BackupService.getBackupPath(backupId);

      if (!backupPath) {
        return res.status(404).json({ error: 'Backup not found' });
      }

      res.download(backupPath);
    } catch (error) {
      logger.error('Download backup error:', error);
      res.status(500).json({ error: 'Failed to download backup' });
    }
  }

  static async deleteBackup(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const backupId = parseId(req.params.id);
      if (!backupId) return res.status(400).json({ error: 'Invalid backup ID' });
      const success = BackupService.deleteBackup(backupId);

      if (!success) {
        return res.status(404).json({ error: 'Backup not found' });
      }

      res.json({ success: true });
    } catch (error) {
      logger.error('Delete backup error:', error);
      res.status(500).json({ error: 'Failed to delete backup' });
    }
  }

  static async restoreBackup(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const backupId = parseId(req.params.id);
      if (!backupId) return res.status(400).json({ error: 'Invalid backup ID' });

      const result = BackupService.restoreBackup(backupId);

      if (!result.success) {
        // Distinguish between "not found" and other errors
        if (result.error === 'Backup not found' || result.error === 'Backup file not found on disk') {
          return res.status(404).json({ error: result.error });
        }
        return res.status(500).json({ error: result.error || 'Failed to restore backup' });
      }

      res.json({ success: true });
    } catch (error) {
      logger.error('Restore backup error:', error);
      res.status(500).json({ error: 'Failed to restore backup' });
    }
  }

  static backupUploadMiddleware = backupUpload.single('file');

  static async uploadBackup(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });

      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const result = BackupService.uploadBackup(req.file.path, req.file.originalname);

      if (!result.success) {
        return res.status(400).json({ error: result.error || 'Upload failed' });
      }

      res.json(result.backup);
    } catch (error) {
      logger.error('Upload backup error:', error);
      res.status(500).json({ error: 'Failed to upload backup' });
    }
  }
}

export class SettingsController {
  static async getSettings(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const db = getDatabase();
      const settings = db.prepare(
        `SELECT
           user_id,
           email_notifications_enabled,
           daily_reminder_time,
           timezone,
           auto_link_events,
           smtp_host,
           smtp_port,
           smtp_user,
           smtp_password,
           smtp_from,
           llm_provider,
           llm_api_key,
           llm_model,
           llm_base_url,
           llm_key_facts_prompt,
           llm_fun_facts_prompt,
           llm_suggestion_model
         FROM settings
         WHERE user_id = ?`
      ).get(req.user.userId) as Record<string, unknown> | undefined;
      if (settings && settings.smtp_password) {
        // Mask the SMTP password in API responses
        settings.smtp_password = MASKED_SECRET;
      }
      if (settings && settings.llm_api_key) {
        // Mask the LLM API key in API responses
        settings.llm_api_key = MASKED_SECRET;
      }
      res.json({ settings, demo_mode: config.demoMode });
    } catch (error) {
      logger.error('Get settings error:', error);
      res.status(500).json({ error: 'Failed to get settings' });
    }
  }

  static async updateSettings(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const db = getDatabase();

      const fields: string[] = [];
      const values: any[] = [];

      // Accept both camelCase (from frontend) and snake_case (from types)
      const emailEnabled = req.body.emailEnabled ?? req.body.email_notifications_enabled;
      const dailyReminderTime = req.body.dailyReminderTime ?? req.body.daily_reminder_time;
      const timezone = req.body.timezone;
      const smtpHost = req.body.smtpHost ?? req.body.smtp_host;
      const smtpPort = req.body.smtpPort ?? req.body.smtp_port;
      const smtpUser = req.body.smtpUser ?? req.body.smtp_user;
      const smtpPassword = req.body.smtpPassword ?? req.body.smtp_password;
      const smtpFrom = req.body.emailFrom ?? req.body.smtp_from;
      const autoLinkEvents = req.body.autoLinkEvents ?? req.body.auto_link_events;
      const llmProvider = req.body.llmProvider ?? req.body.llm_provider;
      const llmApiKey = req.body.llmApiKey ?? req.body.llm_api_key;
      const llmModel = req.body.llmModel ?? req.body.llm_model;
      const llmBaseUrl = req.body.llmBaseUrl ?? req.body.llm_base_url;
      const llmKeyFactsPrompt = req.body.llmKeyFactsPrompt ?? req.body.llm_key_facts_prompt;
      const llmFunFactsPrompt = req.body.llmFunFactsPrompt ?? req.body.llm_fun_facts_prompt;
      const llmSuggestionModel = req.body.llmSuggestionModel ?? req.body.llm_suggestion_model;

      if (llmProvider !== undefined || llmBaseUrl !== undefined) {
        const currentSettings = db.prepare(
          'SELECT llm_provider, llm_base_url FROM settings WHERE user_id = ?'
        ).get(req.user.userId) as { llm_provider?: string | null; llm_base_url?: string | null } | undefined;

        const effectiveProvider = (llmProvider ?? currentSettings?.llm_provider ?? '').trim().toLowerCase();
        const effectiveBaseUrl = llmBaseUrl ?? currentSettings?.llm_base_url;

        if (effectiveBaseUrl) {
          if (!effectiveProvider) {
            return res.status(400).json({ error: 'LLM provider must be configured before setting a custom base URL' });
          }

          try {
            await validateLLMBaseUrl(effectiveBaseUrl, effectiveProvider);
          } catch (error) {
            const message = error instanceof Error ? error.message : 'Invalid LLM base URL';
            return res.status(400).json({ error: message });
          }
        }
      }

      if (emailEnabled !== undefined) {
        fields.push('email_notifications_enabled = ?');
        values.push(emailEnabled ? 1 : 0);
      }
      if (dailyReminderTime !== undefined) {
        fields.push('daily_reminder_time = ?');
        values.push(dailyReminderTime);
      }
      if (timezone !== undefined) {
        fields.push('timezone = ?');
        values.push(timezone);
      }
      if (smtpHost !== undefined) {
        fields.push('smtp_host = ?');
        values.push(smtpHost);
      }
      if (smtpPort !== undefined) {
        fields.push('smtp_port = ?');
        values.push(smtpPort);
      }
      if (smtpUser !== undefined) {
        fields.push('smtp_user = ?');
        values.push(smtpUser);
      }
      if (smtpPassword !== undefined && smtpPassword !== MASKED_SECRET) {
        fields.push('smtp_password = ?');
        values.push(encryptOptionalSecret(smtpPassword));
      }
      if (smtpFrom !== undefined) {
        fields.push('smtp_from = ?');
        values.push(smtpFrom);
      }
      if (autoLinkEvents !== undefined) {
        fields.push('auto_link_events = ?');
        values.push(autoLinkEvents ? 1 : 0);
      }
      if (llmProvider !== undefined) {
        fields.push('llm_provider = ?');
        values.push(llmProvider || null);
      }
      if (llmApiKey !== undefined && llmApiKey !== MASKED_SECRET) {
        fields.push('llm_api_key = ?');
        values.push(encryptOptionalSecret(llmApiKey || null));
      }
      if (llmModel !== undefined) {
        fields.push('llm_model = ?');
        values.push(llmModel || null);
      }
      if (llmBaseUrl !== undefined) {
        fields.push('llm_base_url = ?');
        values.push(llmBaseUrl || null);
      }
      if (llmKeyFactsPrompt !== undefined) {
        fields.push('llm_key_facts_prompt = ?');
        values.push(llmKeyFactsPrompt || null);
      }
      if (llmFunFactsPrompt !== undefined) {
        fields.push('llm_fun_facts_prompt = ?');
        values.push(llmFunFactsPrompt || null);
      }
      if (llmSuggestionModel !== undefined) {
        fields.push('llm_suggestion_model = ?');
        values.push(llmSuggestionModel || null);
      }

      if (fields.length > 0) {
        values.push(req.user.userId);
        db.prepare(`UPDATE settings SET ${fields.join(', ')} WHERE user_id = ?`).run(...values);
      }

      res.json({ success: true });
    } catch (error) {
      logger.error('Update settings error:', error);
      res.status(500).json({ error: 'Failed to update settings' });
    }
  }

  static async getWhereMyMvpsStatus(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const status = await WhereMyMvpsService.getStatus(req.user.userId);
      res.json(status);
    } catch (error) {
      logger.error('Get WhereMyMVPs status error:', error);
      res.status(500).json({ error: 'Failed to get WhereMyMVPs status' });
    }
  }

  static async updateWhereMyMvpsToken(req: Request, res: Response) {
    try {
      if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
      const status = await WhereMyMvpsService.storeToken(req.user.userId, req.body.token);
      res.json(status);
    } catch (error) {
      if (error instanceof WhereMyMvpsError) {
        return res.status(error.status).json({ error: error.message, code: error.code });
      }

      logger.error('Update WhereMyMVPs token error:', error);
      res.status(500).json({ error: 'Failed to update WhereMyMVPs token' });
    }
  }
}
