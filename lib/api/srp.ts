import { apiClient } from './client';
import type { SRPRequest, PaginatedResponse, PaymentMethod } from '@/types';
import type { SRPListParams, SRPUpdateRequest, SRPStats } from '@/types/api';

export const srpApi = {
  list: async (params: SRPListParams = {}): Promise<PaginatedResponse<SRPRequest>> => {
    return apiClient.get<PaginatedResponse<SRPRequest>>('/api/admin/srp', {
      params,
    });
  },

  getById: async (id: number): Promise<SRPRequest> => {
    return apiClient.get<SRPRequest>(`/api/admin/srp/${id}`);
  },

  update: async (id: number, data: SRPUpdateRequest): Promise<SRPRequest> => {
    return apiClient.put<SRPRequest>(`/api/admin/srp/${id}`, data);
  },

  approve: async (id: number, payoutAmount?: number): Promise<SRPRequest> => {
    return apiClient.post<SRPRequest>(`/api/admin/srp/${id}/approve`, {
      payout_amount: payoutAmount,
    });
  },

  reject: async (id: number, reason: string): Promise<SRPRequest> => {
    return apiClient.post<SRPRequest>(`/api/admin/srp/${id}/reject`, {
      reject_reason: reason,
    });
  },

  markPaid: async (id: number, paymentMethod?: PaymentMethod): Promise<SRPRequest> => {
    return apiClient.post<SRPRequest>(`/api/admin/srp/${id}/paid`, {
      payment_method: paymentMethod,
    });
  },

  reopen: async (id: number): Promise<SRPRequest> => {
    return apiClient.post<SRPRequest>(`/api/admin/srp/${id}/reopen`);
  },

  getStats: async (): Promise<SRPStats> => {
    return apiClient.get<SRPStats>('/api/admin/srp/stats');
  },

  delete: async (id: number): Promise<void> => {
    return apiClient.delete<void>(`/api/admin/srp/${id}`);
  },
};
