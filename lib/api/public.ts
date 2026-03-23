import { apiClient } from './client';
import type { FleetsResponse, DoctrinesResponse, SRPConfigResponse } from '@/types/api';

export const publicApi = {
  getFleets: async (params?: {
    from_date?: string;
    to_date?: string;
    limit?: number;
    include_completed?: boolean;
  }): Promise<FleetsResponse> => {
    return await apiClient.get<FleetsResponse>('/api/public/fleets', { params });
  },

  getDoctrines: async (params?: { fleet_type_id?: number }): Promise<DoctrinesResponse> => {
    return await apiClient.get<DoctrinesResponse>('/api/public/doctrines', { params });
  },

  getSRPConfig: async (): Promise<SRPConfigResponse> => {
    return await apiClient.get<SRPConfigResponse>('/api/public/srp-config');
  },
};
