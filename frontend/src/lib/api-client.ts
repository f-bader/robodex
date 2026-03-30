import axios, { AxiosError } from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';
const AUTH_BYPASS = import.meta.env.VITE_AUTH_BYPASS === 'true';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('authToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle IP changes and token refresh
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  (error: AxiosError<{ error?: string; code?: string }>) => {
    
    // Handle IP address change
    if (error.response?.data?.code === 'IP_CHANGED') {
      // Clear auth token and redirect to login
      localStorage.removeItem('authToken');
      window.location.href = '/login?reason=ip_changed';
      return Promise.reject(error);
    }

    // Handle unauthorized (401)
    if (error.response?.status === 401 && !AUTH_BYPASS) {
      localStorage.removeItem('authToken');
      if (window.location.pathname !== '/login' && window.location.pathname !== '/setup') {
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;
