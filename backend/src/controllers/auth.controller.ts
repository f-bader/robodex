import { Request, Response } from 'express';
import { AuthService } from '../services/auth.service';
import { parseId } from '../utils/validation';
import { authLimiter, authRateLimitKey } from '../middleware/rate-limit';
import logger from '../utils/logger';

export class AuthController {
  /**
   * Check if setup is complete
   */
  static async checkSetup(req: Request, res: Response) {
    try {
      const setupComplete = AuthService.isSetupComplete();
      const hasUser = AuthService.hasUser();
      res.json({
        setup_complete: setupComplete,
        has_user: hasUser,
      });
    } catch (error) {
      logger.error('Setup check error:', error);
      res.status(500).json({ error: 'Failed to check setup status' });
    }
  }

  /**
   * Step 1: Generate recovery phrase and create user
   */
  static async setupRecoveryPhrase(req: Request, res: Response) {
    try {
      if (AuthService.hasUser()) {
        return res.status(400).json({ error: 'User already exists' });
      }

      // Single-user app - use default username
      const username = 'user';
      const { userId, recoveryPhrase } = await AuthService.createUser(username);

      // Create session and generate token for the setup process
      const token = await AuthService.createSession(userId, req);

      // Set HTTP-only cookie for the setup flow
      res.cookie('token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });

      res.json({
        success: true,
        user_id: userId,
        recovery_phrase: recoveryPhrase,
      });
    } catch (error) {
      logger.error('Setup recovery phrase error:', error);
      res.status(500).json({ error: 'Failed to create user' });
    }
  }

  /**
   * Step 2: Generate passkey registration options
   */
  static async generatePasskeyOptions(req: Request, res: Response) {
    try {
      // Block if setup is already complete (passkey registered)
      if (AuthService.isSetupComplete()) {
        return res.status(403).json({ error: 'Setup already complete' });
      }

      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const options = await AuthService.generatePasskeyRegistrationOptions(req.user.userId);

      res.json({ options });
    } catch (error) {
      logger.error('Generate passkey options error:', error);
      res.status(500).json({ error: 'Failed to generate passkey options' });
    }
  }

  /**
   * Step 2: Verify passkey registration
   */
  static async verifyPasskeyRegistration(req: Request, res: Response) {
    try {
      // Block if setup is already complete (passkey registered)
      if (AuthService.isSetupComplete()) {
        return res.status(403).json({ error: 'Setup already complete' });
      }

      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const { credential, device_name } = req.body;

      if (!credential) {
        return res.status(400).json({ error: 'Credential required' });
      }

      const passkeyId = await AuthService.verifyPasskeyRegistration(
        req.user.userId,
        credential,
        device_name
      );

      // Setup complete -- reset rate limiter so the fresh session starts clean
      authLimiter.resetKey(authRateLimitKey(req));

      res.json({
        success: true,
        passkey_id: passkeyId,
      });
    } catch (error: any) {
      logger.error('Verify passkey registration error:', error);
      res.status(400).json({ error: 'Failed to verify passkey' });
    }
  }

  /**
   * Step 3: Configure email settings
   */
  static async setupEmail(req: Request, res: Response) {
    try {
      // Block if setup is already complete (passkey registered)
      if (AuthService.isSetupComplete()) {
        return res.status(403).json({ error: 'Setup already complete' });
      }

      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      AuthService.updateEmailSettings(req.user.userId, req.body);

      res.json({ success: true });
    } catch (error) {
      logger.error('Setup email error:', error);
      res.status(500).json({ error: 'Failed to configure email settings' });
    }
  }

  /**
   * Login: Generate passkey authentication options
   */
  static async generateLoginOptions(req: Request, res: Response) {
    try {
      const { options, challengeId } = await AuthService.generatePasskeyAuthenticationOptions();
      res.json({ options, challenge_id: challengeId });
    } catch (error) {
      logger.error('Generate login options error:', error);
      res.status(500).json({ error: 'Failed to generate login options' });
    }
  }

  /**
   * Login: Verify passkey authentication
   */
  static async verifyLogin(req: Request, res: Response) {
    try {
      const { credential, challenge_id } = req.body;

      if (!credential || !challenge_id) {
        return res.status(400).json({ error: 'Credential and challenge ID required' });
      }

      const { token, user } = await AuthService.verifyPasskeyAuthentication(
        credential,
        challenge_id,
        req
      );

      // Set HTTP-only cookie
      res.cookie('token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });

      res.json({
        success: true,
        user: {
          id: user.id,
          username: user.username,
        },
      });
    } catch (error: any) {
      logger.error('Verify login error:', error);
      res.status(401).json({ error: 'Authentication failed' });
    }
  }

  /**
   * Recovery: Verify recovery phrase and create session
   */
  static async verifyRecovery(req: Request, res: Response) {
    try {
      const { recovery_phrase } = req.body;

      if (!recovery_phrase) {
        return res.status(400).json({ error: 'Recovery phrase required' });
      }

      const { userId, username } = await AuthService.verifyRecoveryPhrase(recovery_phrase);

      // Create full session
      const token = await AuthService.createSession(userId, req);

      // Set HTTP-only cookie
      res.cookie('token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });

      res.json({
        success: true,
        user_id: userId,
      });
    } catch (error: any) {
      logger.error('Recovery verification error:', error);
      res.status(401).json({ error: 'Invalid recovery phrase' });
    }
  }

  /**
   * Regenerate recovery phrase (authenticated)
   */
  static async regenerateRecoveryPhrase(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const recoveryPhrase = await AuthService.regenerateRecoveryPhrase(req.user.userId);

      res.json({
        success: true,
        recovery_phrase: recoveryPhrase,
      });
    } catch (error) {
      logger.error('Regenerate recovery phrase error:', error);
      res.status(500).json({ error: 'Failed to regenerate recovery phrase' });
    }
  }

  /**
   * Get current user info
   */
  static async getMe(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      res.json({
        user: {
          id: req.user.userId,
          username: req.user.username,
        },
      });
    } catch (error) {
      logger.error('Get me error:', error);
      res.status(500).json({ error: 'Failed to get user info' });
    }
  }

  /**
   * Logout
   */
  static async logout(req: Request, res: Response) {
    try {
      if (req.user?.sessionId) {
        AuthService.logout(req.user.sessionId);
      }

      res.clearCookie('token');
      res.json({ success: true });
    } catch (error) {
      logger.error('Logout error:', error);
      res.status(500).json({ error: 'Failed to logout' });
    }
  }

  /**
   * Get user sessions
   */
  static async getSessions(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const sessions = AuthService.getSessions(req.user.userId, req.user.sessionId);

      res.json(sessions);
    } catch (error) {
      logger.error('Get sessions error:', error);
      res.status(500).json({ error: 'Failed to get sessions' });
    }
  }

  /**
   * Revoke session
   */
  static async revokeSession(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const sessionId = parseId(req.params.id);
      if (!sessionId) return res.status(400).json({ error: 'Invalid session ID' });
      const success = AuthService.revokeSession(req.user.userId, sessionId);

      if (!success) {
        return res.status(404).json({ error: 'Session not found' });
      }

      res.json({ success: true });
    } catch (error) {
      logger.error('Revoke session error:', error);
      res.status(500).json({ error: 'Failed to revoke session' });
    }
  }

  /**
   * Revoke all other sessions
   */
  static async revokeOtherSessions(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const revokedCount = AuthService.revokeOtherSessions(
        req.user.userId,
        req.user.sessionId
      );

      res.json({
        success: true,
        revoked_count: revokedCount,
      });
    } catch (error) {
      logger.error('Revoke other sessions error:', error);
      res.status(500).json({ error: 'Failed to revoke sessions' });
    }
  }

  /**
   * Get passkeys
   */
  static async getPasskeys(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const passkeys = AuthService.getPasskeys(req.user.userId);
      res.json(passkeys);
    } catch (error) {
      logger.error('Get passkeys error:', error);
      res.status(500).json({ error: 'Failed to get passkeys' });
    }
  }

  /**
   * Generate passkey registration options for authenticated user
   */
  static async generatePasskeyOptionsAuth(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const options = await AuthService.generatePasskeyRegistrationOptions(req.user.userId);

      res.json({ options });
    } catch (error) {
      logger.error('Generate passkey options error:', error);
      res.status(500).json({ error: 'Failed to generate passkey options' });
    }
  }

  /**
   * Add passkey
   */
  static async addPasskey(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const { credential, device_name } = req.body;

      if (!credential) {
        return res.status(400).json({ error: 'Credential required' });
      }

      const passkeyId = await AuthService.verifyPasskeyRegistration(
        req.user.userId,
        credential,
        device_name
      );

      res.json({
        success: true,
        passkey_id: passkeyId,
      });
    } catch (error: any) {
      logger.error('Add passkey error:', error);
      res.status(400).json({ error: 'Failed to add passkey' });
    }
  }

  /**
   * Delete passkey
   */
  static async deletePasskey(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated' });
      }

      const passkeyId = parseId(req.params.id);
      if (!passkeyId) return res.status(400).json({ error: 'Invalid passkey ID' });
      const success = AuthService.deletePasskey(req.user.userId, passkeyId);

      if (!success) {
        return res.status(404).json({ error: 'Passkey not found' });
      }

      res.json({ success: true });
    } catch (error: unknown) {
      if (error instanceof Error && error.message.includes('at least one passkey')) {
        return res.status(400).json({ error: error.message });
      }

      logger.error('Delete passkey error:', error);
      res.status(500).json({ error: 'Failed to delete passkey' });
    }
  }
}
