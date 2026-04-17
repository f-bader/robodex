import axios, { AxiosError } from 'axios';
import { authBypassEnabled } from './auth-bypass';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Response interceptor to handle IP changes and auth errors
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  (error: AxiosError<{ error?: string; code?: string }>) => {
    
    // Handle IP address change
    if (error.response?.data?.code === 'IP_CHANGED') {
      window.location.href = '/login?reason=ip_changed';
      return Promise.reject(error);
    }

    // Handle unauthorized (401)
    if (error.response?.status === 401 && !authBypassEnabled) {
      if (window.location.pathname !== '/login' && window.location.pathname !== '/setup') {
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;
