import apiClient from '../api-client';
import type {
  DashboardResponse,
  FunFactsResponse,
  RecycleBinItem,
  Settings,
  UpdateSettingsRequest,
  WhereMyMvpsTokenStatus,
  UpdateWhereMyMvpsTokenRequest,
  Backup,
  InsightSummary,
  InsightPeriod,
  GetNetworkGraphParams,
  NetworkGraphResponse,
} from '@robodex/shared';

// Dashboard API
export const dashboardApi = {
  get: async (): Promise<DashboardResponse> => {
    const { data } = await apiClient.get('/dashboard');
    return data;
  },
  generateFunFacts: async (): Promise<FunFactsResponse> => {
    const { data } = await apiClient.post('/dashboard/fun-facts');
    return data;
  },
};

// Recycle Bin API
export const recycleBinApi = {
  getAll: async (): Promise<RecycleBinItem[]> => {
    const { data } = await apiClient.get('/recycle-bin');
    return data;
  },

  restore: async (id: string): Promise<void> => {
    await apiClient.post(`/recycle-bin/${id}/restore`);
  },

  permanentDelete: async (id: string): Promise<void> => {
    await apiClient.delete(`/recycle-bin/${id}`);
  },
};

// Settings API
export const settingsApi = {
  get: async (): Promise<Settings> => {
    const { data } = await apiClient.get('/settings');
    return data.settings;
  },

  update: async (settings: UpdateSettingsRequest): Promise<Settings> => {
    const { data } = await apiClient.put('/settings', settings);
    return data;
  },

  getWhereMyMvpsStatus: async (): Promise<WhereMyMvpsTokenStatus> => {
    const { data } = await apiClient.get('/settings/wheremymvps');
    return data;
  },

  updateWhereMyMvpsToken: async (request: UpdateWhereMyMvpsTokenRequest): Promise<WhereMyMvpsTokenStatus> => {
    const { data } = await apiClient.put('/settings/wheremymvps/token', request);
    return data;
  },
};

// Backups API
export const backupApi = {
  getAll: async (): Promise<Backup[]> => {
    const { data } = await apiClient.get('/backups');
    return data;
  },

  create: async (): Promise<Backup> => {
    const { data } = await apiClient.post('/backups/create');
    return data;
  },

  download: async (id: number, filename: string): Promise<void> => {
    const response = await apiClient.get(`/backups/${id}/download`, {
      responseType: 'blob',
    });
    
    // Create download link
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  delete: async (id: number): Promise<void> => {
    await apiClient.delete(`/backups/${id}`);
  },

  restore: async (id: number): Promise<void> => {
    await apiClient.post(`/backups/${id}/restore`);
  },

  upload: async (file: File): Promise<Backup> => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post('/backups/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
};

// Insights API (AI-generated network summaries)
export const insightsApi = {
  getSummaries: async (): Promise<InsightSummary[]> => {
    const { data } = await apiClient.get('/insights/summaries');
    return data.summaries;
  },

  regenerateSummary: async (period: InsightPeriod): Promise<InsightSummary> => {
    const { data } = await apiClient.post(`/insights/summaries/${period}`);
    return data.summary;
  },
};

// Network graph API
export const networkApi = {
  getGraph: async (params: GetNetworkGraphParams = {}): Promise<NetworkGraphResponse> => {
    const { data } = await apiClient.get('/network', {
      params: {
        q: params.q,
        limit: params.limit,
        types: params.types?.join(','),
      },
    });
    return data;
  },
};

// Export all APIs
export * from './auth';
export * from './contacts';
export * from './features';
