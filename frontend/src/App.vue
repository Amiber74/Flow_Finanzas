<script setup lang="ts">
import { onMounted } from 'vue';
import { RouterView } from 'vue-router';
import AppShell from '@/components/AppShell.vue';
import ChangePasswordModal from '@/components/ChangePasswordModal.vue';
import LoginView from '@/components/LoginView.vue';
import QuickExpenseModal from '@/components/QuickExpenseModal.vue';
import ToastContainer from '@/components/ToastContainer.vue';
import { setUnauthorizedHandler } from '@/services/api';
import { useAuthStore } from '@/stores/auth.store';
import { useFinanceStore } from '@/stores/finance.store';

const auth = useAuthStore();
const financeStore = useFinanceStore();

onMounted(async () => {
  setUnauthorizedHandler(() => {
    auth.handleUnauthorized();
  });
  await auth.bootstrap();
  if (auth.isAuthenticated) {
    void financeStore.refreshDashboard();
  }
});
</script>

<template>
  <ToastContainer />

  <div
    v-if="!auth.initialized"
    class="flex min-h-screen items-center justify-center bg-[var(--color-bg)] px-4 text-sm text-slate-400"
  >
    Verificando sesión...
  </div>

  <LoginView v-else-if="!auth.isAuthenticated" />

  <template v-else>
    <AppShell>
      <RouterView />
    </AppShell>
    <QuickExpenseModal />
    <ChangePasswordModal />
  </template>
</template>
