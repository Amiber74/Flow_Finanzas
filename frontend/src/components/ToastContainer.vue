<script setup lang="ts">
import AppIcon from '@/components/AppIcon.vue';
import { useFinanceStore } from '@/stores/finance.store';

const store = useFinanceStore();
</script>

<template>
  <div
    class="pointer-events-none fixed top-4 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
    aria-live="polite"
  >
    <div
      v-for="toast in store.toasts"
      :key="toast.id"
      class="pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg backdrop-blur transition-all"
      :class="{
        'border-emerald-200 bg-emerald-50/95 text-emerald-900':
          toast.kind === 'success',
        'border-rose-200 bg-rose-50/95 text-rose-900': toast.kind === 'error',
        'border-slate-200 bg-white/95 text-slate-900': toast.kind === 'info',
      }"
    >
      <AppIcon
        :name="toast.kind === 'error' ? 'alert' : 'check'"
        :size="18"
        class="mt-0.5 shrink-0"
      />
      <p class="flex-1 font-medium leading-snug">{{ toast.text }}</p>
      <button
        type="button"
        class="rounded p-0.5 opacity-70 hover:opacity-100"
        aria-label="Cerrar notificación"
        @click="store.dismissToast(toast.id)"
      >
        <AppIcon name="close" :size="16" />
      </button>
    </div>
  </div>
</template>
