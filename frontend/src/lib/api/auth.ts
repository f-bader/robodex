import apiClient from '../api-client';
import { startRegistration, startAuthentication } from '@simplewebauthn/browser';
import type {
  SetupStatusResponse,
  SetupPasswordRequest,
  SetupPasswordResponse,
  LoginPasswordRequest,
  LoginResponse,
  Passkey,
  Session,
} from '@robodex/shared';

// Setup wizard APIs
export const authApi = {
  // Check setup status
  getSetupStatus: async (): Promise<SetupStatusResponse> => {
    const { data } = await apiClient.get('/auth/setup/init');
    return data;
  },

  // Step 1: Create password
  setupPassword: async (password: string): Promise<SetupPasswordResponse> => {
    const { data } = await apiClient.post<SetupPasswordResponse>('/auth/setup/password', {
      password,
    } as SetupPasswordRequest);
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

  // Login with password
  loginWithPassword: async (password: string): Promise<LoginResponse> => {
    const { data } = await apiClient.post<LoginResponse>('/auth/login/password', {
      password,
    } as LoginPasswordRequest);
    return data;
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

  // Logout
  logout: async (): Promise<void> => {
    await apiClient.post('/auth/logout');
  },

  // Session management
  getSessions: async (): Promise<Session[]> => {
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
    const { data: options } = await apiClient.post('/auth/passkeys/register/begin', { name });
    
    // Start WebAuthn registration
    const credential = await startRegistration(options);
    
    // Complete registration
    await apiClient.post('/auth/passkeys/register/complete', credential);
  },

  deletePasskey: async (passkeyId: string): Promise<void> => {
    await apiClient.delete(`/auth/passkeys/${passkeyId}`);
  },

  renamePasskey: async (passkeyId: string, name: string): Promise<void> => {
    await apiClient.patch(`/auth/passkeys/${passkeyId}`, { name });
  },
};
