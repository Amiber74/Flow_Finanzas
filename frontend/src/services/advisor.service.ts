import { apiClient } from '@/services/api';
import type {
  AdvisorChatResponse,
  AdvisorClearResponse,
  AdvisorOverview,
} from '@/types/finance';

export const advisorService = {
  getOverview: () => apiClient.get<AdvisorOverview>('/api/advisor/overview'),
  sendMessage: (message: string) =>
    apiClient.post<AdvisorChatResponse>('/api/advisor/chat', { message }),
  clearMessages: () =>
    apiClient.delete<AdvisorClearResponse>('/api/advisor/messages'),
};
