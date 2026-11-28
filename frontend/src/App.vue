<script setup lang="ts">
import { onMounted } from 'vue';
import { RouterView } from 'vue-router';
import AppShell from '@/components/AppShell.vue';
import QuickExpenseModal from '@/components/QuickExpenseModal.vue';
import ToastContainer from '@/components/ToastContainer.vue';
import { useFinanceStore } from '@/stores/finance.store';

const store = useFinanceStore();

onMounted(() => {
  void store.refreshDashboard();
});
</script>

<template>
  <ToastContainer />
  <AppShell>
    <RouterView />
  </AppShell>
  <QuickExpenseModal />
</template>
