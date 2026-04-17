import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { authenticateRequest } from '../middleware/auth';
import { authLimiter } from '../middleware/rate-limit';
import { validateRequest } from '../middleware/errors';
import * as v from '../utils/validators';

const router = Router();
router.use(authLimiter);

// Setup wizard endpoints (no auth required)
router.get('/setup/init', AuthController.checkSetup);
router.post('/setup/recovery-phrase', AuthController.setupRecoveryPhrase);
router.post('/setup/passkey/options', authenticateRequest, v.setupPasskeyOptions, validateRequest, AuthController.generatePasskeyOptions);
router.post('/setup/passkey/verify', authenticateRequest, v.setupPasskeyVerify, validateRequest, AuthController.verifyPasskeyRegistration);
router.post('/setup/email', authenticateRequest, v.setupEmail, validateRequest, AuthController.setupEmail);

// Login endpoints (no auth required)
router.post('/login/passkey/options', AuthController.generateLoginOptions);
router.post('/login/passkey/verify', v.loginVerify, validateRequest, AuthController.verifyLogin);

// Recovery endpoint (no auth required)
router.post('/recovery/verify', v.recoveryVerify, validateRequest, AuthController.verifyRecovery);

// Authenticated endpoints
router.get('/me', authenticateRequest, AuthController.getMe);
router.post('/logout', authenticateRequest, AuthController.logout);

// Recovery phrase regeneration (authenticated)
router.post('/recovery-phrase/regenerate', authenticateRequest, AuthController.regenerateRecoveryPhrase);

// Session management
router.get('/sessions', authenticateRequest, AuthController.getSessions);
router.delete('/sessions/:id', authenticateRequest, AuthController.revokeSession);
router.post('/sessions/revoke-others', authenticateRequest, AuthController.revokeOtherSessions);

// Passkey management
router.get('/passkeys', authenticateRequest, AuthController.getPasskeys);
router.post('/passkeys/register/options', authenticateRequest, AuthController.generatePasskeyOptionsAuth);
router.post('/passkeys/register/verify', authenticateRequest, v.addPasskey, validateRequest, AuthController.addPasskey);
router.delete('/passkeys/:id', authenticateRequest, AuthController.deletePasskey);

export default router;
