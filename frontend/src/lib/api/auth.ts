import apiClient from '../api-client';
import { startRegistration, startAuthentication } from '@simplewebauthn/browser';
import type {
  SetupStatusResponse,
  SetupRecoveryPhraseResponse,
  RecoveryVerifyResponse,
  RegenerateRecoveryPhraseResponse,
  LoginResponse,
  Passkey,
  SessionListItem,
} from '@robodex/shared';

// Setup wizard APIs
export const authApi = {
  // Check setup status
  getSetupStatus: async (): Promise<SetupStatusResponse> => {
    const { data } = await apiClient.get('/auth/setup/init');
    return data;
  },

  // Step 1: Generate recovery phrase and create user
  setupRecoveryPhrase: async (): Promise<SetupRecoveryPhraseResponse> => {
    const { data } = await apiClient.post<SetupRecoveryPhraseResponse>('/auth/setup/recovery-phrase');
    return data;
  },

  // Step 2: Register passkey
  registerPasskey: async (userId: number, name?: string): Promise<void> => {
    // Get registration options from server
    const { data } = await apiClient.post('/auth/setup/passkey/options', { 
      user_id: userId,
      name 
    });
    
    // Start WebAuthn registration
    const credential = await startRegistration(data.options);
    
    // Complete registration
    await apiClient.post('/auth/setup/passkey/verify', { 
      user_id: userId,
      credential,
      device_name: name
    });
  },

  // Step 3: Configure email (optional)
  setupEmail: async (config: { smtpHost: string; smtpPort: number; smtpUser: string; smtpPassword: string; emailFrom: string; emailEnabled: boolean }): Promise<void> => {
    await apiClient.post('/auth/setup/email', config);
  },

  // Login with passkey
  loginWithPasskey: async (): Promise<LoginResponse> => {
    // Get authentication options from server
    const { data } = await apiClient.post('/auth/login/passkey/options');
    
    // Start WebAuthn authentication
    const credential = await startAuthentication(data.options);
    
    // Complete authentication
    const { data: response } = await apiClient.post<LoginResponse>('/auth/login/passkey/verify', { credential });
    return response;
  },

  // Recovery phrase verification
  verifyRecoveryPhrase: async (phrase: string): Promise<RecoveryVerifyResponse> => {
    const { data } = await apiClient.post<RecoveryVerifyResponse>('/auth/recovery/verify', {
      recovery_phrase: phrase,
    });
    return data;
  },

  // Regenerate recovery phrase (authenticated)
  regenerateRecoveryPhrase: async (): Promise<RegenerateRecoveryPhraseResponse> => {
    const { data } = await apiClient.post<RegenerateRecoveryPhraseResponse>('/auth/recovery-phrase/regenerate');
    return data;
  },

  // Logout
  logout: async (): Promise<void> => {
    await apiClient.post('/auth/logout');
  },

  // Check current auth status (cookie-based)
  me: async (): Promise<{ user: { id: number; username: string } }> => {
    const { data } = await apiClient.get('/auth/me');
    return data;
  },

  // Session management
  getSessions: async (): Promise<SessionListItem[]> => {
    const { data } = await apiClient.get('/auth/sessions');
    return data;
  },

  revokeSession: async (sessionId: string): Promise<void> => {
    await apiClient.delete(`/auth/sessions/${sessionId}`);
  },

  revokeOtherSessions: async (): Promise<void> => {
    await apiClient.post('/auth/sessions/revoke-others');
  },

  // Passkey management
  getPasskeys: async (): Promise<Passkey[]> => {
    const { data } = await apiClient.get('/auth/passkeys');
    return data;
  },

  addPasskey: async (name?: string): Promise<void> => {
    // Get registration options from server
    const { data } = await apiClient.post('/auth/passkeys/register/options');
    
    // Start WebAuthn registration
    const credential = await startRegistration(data.options);
    
    // Complete registration
    await apiClient.post('/auth/passkeys/register/verify', {
      credential,
      device_name: name,
    });
  },

  deletePasskey: async (passkeyId: string): Promise<void> => {
    await apiClient.delete(`/auth/passkeys/${passkeyId}`);
  },
};
