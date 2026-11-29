import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import {
  clearAuthToken,
  getAuthToken,
  setAuthToken,
} from '@/services/api';
import { authService } from '@/services/auth.service';
import { useFinanceStore } from '@/stores/finance.store';
import type { AuthSessionResponse, AuthUser } from '@/types/finance';

export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthUser | null>(null);
  const initialized = ref(false);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const changePasswordModalOpen = ref(false);

  const isAuthenticated = computed(() => user.value !== null);

  async function bootstrap(): Promise<void> {
    const token = getAuthToken();
    if (!token) {
      user.value = null;
      initialized.value = true;
      return;
    }

    try {
      user.value = await authService.me();
    } catch {
      clearAuthToken();
      user.value = null;
    } finally {
      initialized.value = true;
    }
  }

  async function login(username: string, password: string): Promise<boolean> {
    loading.value = true;
    error.value = null;
    try {
      const session = await authService.login({ username, password });
      setAuthToken(session.accessToken);
      user.value = session.user;
      return true;
    } catch (err) {
      error.value =
        err instanceof Error
          ? err.message
          : 'No pudimos iniciar sesión. Revisá tus credenciales.';
      return false;
    } finally {
      loading.value = false;
    }
  }

  async function changePassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<AuthSessionResponse> {
    const session = await authService.changePassword({
      currentPassword,
      newPassword,
    });
    setAuthToken(session.accessToken);
    user.value = session.user;
    changePasswordModalOpen.value = false;
    return session;
  }

  async function logout(): Promise<void> {
    try {
      if (getAuthToken()) {
        await authService.logout();
      }
    } catch {
      // Limpiar sesión local aunque el backend no responda
    } finally {
      handleUnauthorized();
    }
  }

  function handleUnauthorized(): void {
    clearAuthToken();
    user.value = null;
    changePasswordModalOpen.value = false;
    useFinanceStore().resetState();
  }

  return {
    user,
    initialized,
    loading,
    error,
    changePasswordModalOpen,
    isAuthenticated,
    bootstrap,
    login,
    changePassword,
    logout,
    handleUnauthorized,
  };
});
