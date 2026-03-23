import { apiClient } from './client';
import type { VerifyResponse } from '@/types/api';

export const authApi = {
  verify: async (): Promise<VerifyResponse> => {
    return apiClient.get<VerifyResponse>('/api/auth/verify');
  },

  login: (): void => {
    if (typeof window !== 'undefined') {
      window.location.href = '/api/auth/login';
    }
  },

  logout: async (): Promise<void> => {
    await apiClient.post('/api/auth/logout');
    if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  },
};
