import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { authenticateRequest } from '../middleware/auth';

const router = Router();

// Setup wizard endpoints (no auth required)
router.get('/setup/init', AuthController.checkSetup);
router.post('/setup/password', AuthController.setupPassword);
router.post('/setup/passkey/options', AuthController.generatePasskeyOptions);
router.post('/setup/passkey/verify', AuthController.verifyPasskeyRegistration);
router.post('/setup/email', AuthController.setupEmail);

// Login endpoints (no auth required)
router.post('/login/passkey/options', AuthController.generateLoginOptions);
router.post('/login/passkey/verify', AuthController.verifyLogin);

// Authenticated endpoints
router.get('/me', authenticateRequest, AuthController.getMe);
router.post('/logout', authenticateRequest, AuthController.logout);

// Session management
router.get('/sessions', authenticateRequest, AuthController.getSessions);
router.delete('/sessions/:id', authenticateRequest, AuthController.revokeSession);
router.post('/sessions/revoke-others', authenticateRequest, AuthController.revokeOtherSessions);

// Passkey management
router.get('/passkeys', authenticateRequest, AuthController.getPasskeys);
router.post('/passkeys/register/options', authenticateRequest, AuthController.generatePasskeyOptionsAuth);
router.post('/passkeys/register/verify', authenticateRequest, AuthController.addPasskey);
router.delete('/passkeys/:id', authenticateRequest, AuthController.deletePasskey);

export default router;
