import { Router } from 'express';
import { BackupController, SettingsController } from '../controllers/admin.controllers';
import { authenticateRequest } from '../middleware/auth';
import { backupCreateLimiter, backupUploadLimiter } from '../middleware/rate-limit';
import { validateRequest } from '../middleware/errors';
import * as v from '../utils/validators';

export const backupRoutes = Router();
backupRoutes.use(authenticateRequest);
backupRoutes.get('/', BackupController.getBackups);
backupRoutes.post('/create', backupCreateLimiter, BackupController.createBackup);
backupRoutes.post('/upload', backupUploadLimiter, BackupController.backupUploadMiddleware, BackupController.uploadBackup);
backupRoutes.get('/:id/download', BackupController.downloadBackup);
backupRoutes.post('/:id/restore', BackupController.restoreBackup);
backupRoutes.delete('/:id', BackupController.deleteBackup);

export const settingsRoutes = Router();
settingsRoutes.use(authenticateRequest);
settingsRoutes.get('/', SettingsController.getSettings);
settingsRoutes.get('/wheremymvps', SettingsController.getWhereMyMvpsStatus);
settingsRoutes.put('/wheremymvps/token', v.updateWhereMyMvpsToken, validateRequest, SettingsController.updateWhereMyMvpsToken);
settingsRoutes.put('/', v.updateSettings, validateRequest, SettingsController.updateSettings);
