import { apiClient } from '@/services/api';
import type { AuthSessionResponse, AuthUser } from '@/types/finance';

export const authService = {
  login: (payload: { username: string; password: string }) =>
    apiClient.post<AuthSessionResponse>('/api/auth/login', payload),
  me: () => apiClient.get<AuthUser>('/api/auth/me'),
  changePassword: (payload: { currentPassword: string; newPassword: string }) =>
    apiClient.post<AuthSessionResponse>('/api/auth/change-password', payload),
  logout: () => apiClient.post<{ ok: boolean }>('/api/auth/logout', {}),
};
