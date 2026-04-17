const AUTH_BYPASS = import.meta.env.VITE_AUTH_BYPASS === 'true';

if (AUTH_BYPASS && import.meta.env.PROD) {
  throw new Error('VITE_AUTH_BYPASS must not be enabled in production builds');
}

export const authBypassEnabled = AUTH_BYPASS;
